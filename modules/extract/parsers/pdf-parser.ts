import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { EXTRACTION_LIMITS } from '../../../shared/constants';
import { extractFirstPageMetadata } from '../domain/first-page-metadata';
import { extractLibyanPhonesFromText } from '../domain/metadata-layers';
import { extractGeometricTablePage, type ColumnBoundary } from '../domain/pdf-table-geometry';
import { joinCellTokensRtl, type PositionedToken } from '../domain/rtl-bidi';
import {
  assessPageTextQuality,
  hasGarbledHeaderLines,
  normalizeDigitsAndSpaces,
} from '../domain/text-quality';
import type {
  ExtractedCatalogData,
  HeaderMetadataOcrRunner,
  OcrRunner,
  PdfDocumentMetadata,
  RawExtractedPage,
} from '../domain/types';
import { extractHeaderMetadataWithFallback } from './ocr-runner';
import { extractPdfDocMetadata } from './pdf-cropper';
import { inspectPdfPageHeaderZone } from './pdf-header-signals';
import { runOcrForPendingPages } from './pdf-ocr-batch';

let workerConfigured = false;
let standardFontUrl: string | undefined;

function ensurePdfWorker(): void {
  if (workerConfigured) return;
  const pdfjsRoot = path.join(process.cwd(), 'node_modules', 'pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(pdfjsRoot, 'legacy', 'build', 'pdf.worker.mjs')).href;
  standardFontUrl = pathToFileURL(path.join(pdfjsRoot, 'standard_fonts') + path.sep).href;
  workerConfigured = true;
}

function splitDelimitedLine(line: string): string[] {
  if (line.includes('|')) return line.split('|').map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
  if (line.includes('\t')) return line.split('\t').map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
  return line.split(/\s{2,}/).map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
}

function extractPositionedItems(rawItems: unknown[]): PositionedToken[] {
  const out: PositionedToken[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const c = entry as { str?: unknown; transform?: unknown; width?: unknown };
    if (typeof c.str !== 'string' || !Array.isArray(c.transform) || c.str.trim().length === 0) continue;
    out.push({ str: c.str, x: Number(c.transform[4] ?? 0), y: Number(c.transform[5] ?? 0), width: typeof c.width === 'number' ? c.width : 0 });
  }
  return out;
}

function buildBands(tokens: PositionedToken[], raw: boolean): string[] {
  const sorted = [...tokens].sort((a, b) => b.y - a.y || a.x - b.x);
  const bands: PositionedToken[][] = [];
  for (const tok of sorted) {
    const last = bands[bands.length - 1];
    if (last?.[0] && Math.abs(last[0].y - tok.y) <= 4.5) last.push(tok);
    else bands.push([tok]);
  }
  if (raw) return bands.map((b) => [...b].sort((a, b) => a.x - b.x).map((i) => i.str).join(' ').trim()).filter(Boolean);
  return bands.map((b) => joinCellTokensRtl(b)).filter(Boolean);
}

function extractBottomFooterLines(tokens: PositionedToken[], pageHeight: number): string[] {
  if (tokens.length === 0) return [];
  const cutoffY = Math.max(pageHeight * 0.16, 80);
  return buildBands(tokens.filter((t) => t.y <= cutoffY), false);
}

function buildPipeDelimitedPage(tokens: PositionedToken[]): { lines: string[]; rows: string[][] } | null {
  if (!tokens.some((t) => t.str.includes('|'))) return null;
  const bands: PositionedToken[][] = [];
  const sorted = [...tokens].sort((a, b) => b.y - a.y || a.x - b.x);
  for (const item of sorted) {
    const last = bands[bands.length - 1];
    if (last?.[0] && Math.abs(last[0].y - item.y) <= 3.5) last.push(item);
    else bands.push([item]);
  }
  const lines: string[] = [];
  const rows: string[][] = [];
  for (const band of bands) {
    band.sort((a, b) => a.x - b.x);
    const line = normalizeDigitsAndSpaces(band.map((i) => i.str).join(' '));
    if (!line) continue;
    lines.push(line);
    rows.push(splitDelimitedLine(line));
  }
  return { lines, rows };
}

interface PageMetaSignals {
  hasHeaderImage: boolean;
  headerFingerprint: string | null;
  headerGarbled: boolean;
  headerPhones: string[];
  rawLines: string[];
  footerLines: string[];
}

function attachMetaSignals(page: RawExtractedPage, signals: PageMetaSignals): RawExtractedPage {
  return {
    ...page,
    ...(signals.footerLines.length > 0 ? { footerLines: signals.footerLines } : {}),
    ...(signals.rawLines.length > 0 ? { rawLines: signals.rawLines } : {}),
    hasHeaderImage: signals.hasHeaderImage,
    headerFingerprint: signals.headerFingerprint,
    headerGarbled: signals.headerGarbled,
    headerPhones: signals.headerPhones,
  };
}

interface TextPassPage extends PageMetaSignals {
  pageNumber: number;
  acceptedPage: RawExtractedPage | null;
  boundaries: ColumnBoundary[] | null;
}

async function collectPageMetaSignals(
  pdfPage: pdfjs.PDFPageProxy,
  pageNumber: number,
  totalPages: number,
  positioned: PositionedToken[],
  pageHeight: number,
): Promise<PageMetaSignals> {
  const headerZone = pageNumber === 1
    ? await inspectPdfPageHeaderZone(pdfPage, pageHeight)
    : { hasHeaderImage: false, headerFingerprint: null, imageCountInHeader: 0 };
  const footerLines = pageNumber <= 2 || pageNumber >= totalPages - 1 ? extractBottomFooterLines(positioned, pageHeight) : [];
  const rawLines = pageNumber === 1 ? buildBands(positioned, true) : [];
  const headerGarbled = pageNumber === 1 ? hasGarbledHeaderLines(rawLines) : false;
  const headerPhones = pageNumber === 1 ? extractLibyanPhonesFromText([...rawLines.slice(0, 14), ...footerLines].join('\n')) : [];
  return { hasHeaderImage: headerZone.hasHeaderImage, headerFingerprint: headerZone.headerFingerprint, headerGarbled, headerPhones, rawLines, footerLines };
}

async function inspectTextLayerPage(
  doc: pdfjs.PDFDocumentProxy,
  pageNumber: number,
  totalPages: number,
  fallbackBoundaries: ColumnBoundary[] | null,
): Promise<TextPassPage> {
  const pdfPage = await doc.getPage(pageNumber);
  const viewport = pdfPage.getViewport({ scale: 1 });
  const positioned = extractPositionedItems((await pdfPage.getTextContent()).items);
  const signals = await collectPageMetaSignals(pdfPage, pageNumber, totalPages, positioned, viewport.height);
  const pipeParsed = buildPipeDelimitedPage(positioned);
  if (pipeParsed) {
    const q = assessPageTextQuality(pipeParsed.lines.join('\n'));
    if (q.isAcceptable) {
      const base: RawExtractedPage = {
        pageNumber, lines: pipeParsed.lines, rows: pipeParsed.rows, usedOcr: false, validRatio: q.validRatio,
        rawRowTexts: pipeParsed.rows.map((r) => r.join(' | ')), mergedCounts: pipeParsed.rows.map(() => 1),
      };
      return { pageNumber, ...signals, acceptedPage: attachMetaSignals(base, signals), boundaries: fallbackBoundaries };
    }
  }
  const geo = extractGeometricTablePage(positioned, fallbackBoundaries);
  const q = assessPageTextQuality(geo.page.lines.join('\n'));
  if (q.isAcceptable) {
    const base: RawExtractedPage = { pageNumber, ...geo.page, usedOcr: false, validRatio: q.validRatio };
    return { pageNumber, ...signals, acceptedPage: attachMetaSignals(base, signals), boundaries: geo.boundaries };
  }
  return { pageNumber, ...signals, acceptedPage: null, boundaries: geo.boundaries };
}

function buildFallbackMetadataPage(pass: TextPassPage): RawExtractedPage {
  return attachMetaSignals(
    { pageNumber: pass.pageNumber, lines: pass.rawLines.map(normalizeDigitsAndSpaces).filter(Boolean), rows: [], usedOcr: false },
    pass,
  );
}

async function enrichHeaderMetadataIfNeeded(
  pages: RawExtractedPage[],
  bytes: Uint8Array,
  filename: string,
  pdfInfo: PdfDocumentMetadata | null,
  options: PdfParseOptions,
  firstPass: TextPassPage | undefined,
): Promise<{ supplier: string | null; issuedAt: string | null; confidence: number } | null> {
  if (options.matchedSupplierName && options.matchedSupplierSource) return null;
  const metaPages = pages.length > 0 ? pages : firstPass ? [buildFallbackMetadataPage(firstPass)] : [];
  const preMeta = extractFirstPageMetadata(metaPages, {
    filename,
    pdfInfo,
    headerFingerprint: firstPass?.headerFingerprint ?? null,
    headerPhones: firstPass?.headerPhones ?? [],
    headerGarbled: Boolean(firstPass?.headerGarbled),
    hasHeaderImage: Boolean(firstPass?.hasHeaderImage),
  });
  const needsHeaderCheck =
    Boolean(firstPass?.headerGarbled) ||
    Boolean(firstPass?.hasHeaderImage && (preMeta.rawSupplierName === null || preMeta.supplierSource === 'filename-fallback')) ||
    preMeta.rawSupplierName === null ||
    preMeta.issuedAt === null ||
    preMeta.supplierSource === 'filename-fallback';
  if (!needsHeaderCheck) return null;
  const res = await extractHeaderMetadataWithFallback({
    pdfBytes: bytes,
    filename,
    ...(options.headerMetadataOcrRunner ? { customRunner: options.headerMetadataOcrRunner } : {}),
  });
  return res ? { supplier: res.supplierName, issuedAt: res.issuedAt, confidence: res.confidence } : null;
}

export interface PdfParseOptions {
  filename?: string | undefined;
  hasCustomOcrRunner?: boolean | undefined;
  headerMetadataOcrRunner?: HeaderMetadataOcrRunner | undefined;
  matchedSupplierName?: string | null | undefined;
  matchedSupplierSource?: 'header-fingerprint' | 'phone-match' | null | undefined;
  onOcrProgress?: ((done: number, total: number) => void) | undefined;
  ocrDeadlineMs?: number | undefined;
}

function mergeInspectedPages(inspected: TextPassPage[], ocrPages: Map<number, RawExtractedPage>): RawExtractedPage[] {
  const merged: RawExtractedPage[] = [];
  for (const item of inspected) {
    if (item.acceptedPage) {
      merged.push(item.acceptedPage);
      continue;
    }
    const ocrPage = ocrPages.get(item.pageNumber);
    if (ocrPage) merged.push(attachMetaSignals(ocrPage, item));
  }
  return merged;
}

async function inspectAllPages(doc: pdfjs.PDFDocumentProxy): Promise<TextPassPage[]> {
  if (doc.numPages > EXTRACTION_LIMITS.MAX_PAGES) {
    throw new Error(`تجاوز الملف الحد الأقصى للصفحات (${EXTRACTION_LIMITS.MAX_PAGES})`);
  }
  const inspected: TextPassPage[] = [];
  let boundaries: ColumnBoundary[] | null = null;
  for (let pageNo = 1; pageNo <= doc.numPages; pageNo += 1) {
    const pass = await inspectTextLayerPage(doc, pageNo, doc.numPages, boundaries);
    boundaries = pass.boundaries;
    inspected.push(pass);
  }
  return inspected;
}

export async function parsePdfCatalog(bytes: Uint8Array, ocrRunner: OcrRunner, options: PdfParseOptions = {}): Promise<ExtractedCatalogData> {
  ensurePdfWorker();
  const pdfInfo = await extractPdfDocMetadata(bytes);
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: false, disableFontFace: true,
    ...(standardFontUrl ? { standardFontDataUrl: standardFontUrl } : {}),
  });
  const doc = await loadingTask.promise;
  try {
    const inspected = await inspectAllPages(doc);
    const firstPass = inspected[0];
    const ocrPages = await runOcrForPendingPages(inspected.filter((p) => p.acceptedPage === null), bytes, ocrRunner, {
      hasCustomRunner: Boolean(options.hasCustomOcrRunner),
      onProgress: options.onOcrProgress,
      deadlineMs: options.ocrDeadlineMs,
    });
    const pages = mergeInspectedPages(inspected, ocrPages);
    const totalRows = pages.reduce((sum, p) => sum + p.rows.length, 0);
    if (totalRows > EXTRACTION_LIMITS.MAX_ROWS) throw new Error(`تجاوز الملف الحد الأقصى المسموح للصفوف (${EXTRACTION_LIMITS.MAX_ROWS})`);
    const headerMeta = await enrichHeaderMetadataIfNeeded(pages, bytes, options.filename ?? '', pdfInfo, options, firstPass);
    return {
      pages, engineUsed: 'ts-v2-geometric', filename: options.filename, pdfInfo,
      headerSupplierOverride: headerMeta?.supplier ?? null,
      headerIssuedAtOverride: headerMeta?.issuedAt ?? null,
      headerMetadataConfidence: headerMeta?.confidence,
      headerFingerprint: firstPass?.headerFingerprint ?? null,
      headerPhones: firstPass?.headerPhones ?? [],
      headerGarbled: Boolean(firstPass?.headerGarbled),
      hasHeaderImage: Boolean(firstPass?.hasHeaderImage),
      matchedSupplierName: options.matchedSupplierName ?? null,
      matchedSupplierSource: options.matchedSupplierSource ?? null,
    };
  } finally {
    await loadingTask.destroy();
  }
}
