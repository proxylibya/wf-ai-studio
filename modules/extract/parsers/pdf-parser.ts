import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { EXTRACTION_LIMITS } from '../../../shared/constants';
import { extractFirstPageMetadata } from '../domain/first-page-metadata';
import { extractGeometricTablePage, type ColumnBoundary } from '../domain/pdf-table-geometry';
import { joinCellTokensRtl, type PositionedToken } from '../domain/rtl-bidi';
import { assessPageTextQuality, normalizeDigitsAndSpaces } from '../domain/text-quality';
import type {
  ExtractedCatalogData,
  HeaderMetadataOcrRunner,
  OcrRunner,
  PdfDocumentMetadata,
  RawExtractedPage,
} from '../domain/types';
import { isGeminiVisionConfigured } from './gemini-vision-ocr';
import { extractHeaderMetadataWithFallback, hasLocalTesseractBinary } from './ocr-runner';
import { extractPdfDocMetadata } from './pdf-cropper';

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
  if (line.includes('|')) {
    return line.split('|').map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
  }
  if (line.includes('\t')) {
    return line.split('\t').map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
  }
  return line.split(/\s{2,}/).map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
}

function extractPositionedItems(rawItems: unknown[]): PositionedToken[] {
  const out: PositionedToken[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const candidate = entry as { str?: unknown; transform?: unknown; width?: unknown };
    if (typeof candidate.str !== 'string' || !Array.isArray(candidate.transform)) continue;
    const x = Number(candidate.transform[4] ?? 0);
    const y = Number(candidate.transform[5] ?? 0);
    const width = typeof candidate.width === 'number' ? candidate.width : 0;
    if (candidate.str.trim().length > 0) out.push({ str: candidate.str, x, y, width });
  }
  return out;
}

function extractBottomFooterLines(tokens: PositionedToken[], pageHeight: number): string[] {
  if (tokens.length === 0) return [];
  const cutoffY = Math.max(pageHeight * 0.16, 80);
  const bottom = tokens.filter((t) => t.y <= cutoffY);
  if (bottom.length === 0) return [];
  const sorted = [...bottom].sort((a, b) => b.y - a.y || a.x - b.x);
  const bands: PositionedToken[][] = [];
  for (const tok of sorted) {
    const last = bands[bands.length - 1];
    if (last?.[0] && Math.abs(last[0].y - tok.y) <= 4.5) last.push(tok);
    else bands.push([tok]);
  }
  return bands.map((b) => joinCellTokensRtl(b)).filter((line) => line.length > 0);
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

async function detectPageHeaderImage(page: pdfjs.PDFPageProxy): Promise<boolean> {
  try {
    const opList = await page.getOperatorList();
    return (
      opList.fnArray.includes(pdfjs.OPS.paintImageXObject) ||
      opList.fnArray.includes(pdfjs.OPS.paintInlineImageXObject)
    );
  } catch {
    return false;
  }
}

function parseOcrText(ocrText: string): { lines: string[]; rows: string[][] } {
  const lines = ocrText.split(/\r?\n/).map(normalizeDigitsAndSpaces).filter((l) => l.length > 0);
  const rows = lines.map(splitDelimitedLine).filter((r) => r.length > 0);
  return { lines, rows };
}

function makeStaticPage(
  pageNumber: number,
  lines: string[],
  rows: string[][],
  usedOcr: boolean,
  hasHeaderImage: boolean,
  validRatio: number,
  footerLines?: string[],
): RawExtractedPage {
  return {
    pageNumber,
    lines,
    ...(footerLines && footerLines.length > 0 ? { footerLines } : {}),
    rows,
    usedOcr,
    hasHeaderImage,
    validRatio,
    rawRowTexts: rows.map((r) => r.join(' | ')),
    mergedCounts: rows.map(() => 1),
  };
}

interface TextPassPage {
  pageNumber: number;
  hasHeaderImage: boolean;
  footerLines: string[];
  acceptedPage: RawExtractedPage | null;
  boundaries: ColumnBoundary[] | null;
}

async function inspectTextLayerPage(
  doc: pdfjs.PDFDocumentProxy,
  pageNumber: number,
  totalPages: number,
  fallbackBoundaries: ColumnBoundary[] | null,
): Promise<TextPassPage> {
  const pdfPage = await doc.getPage(pageNumber);
  const hasHeaderImage = pageNumber === 1 ? await detectPageHeaderImage(pdfPage) : false;
  const positioned = extractPositionedItems((await pdfPage.getTextContent()).items);
  const viewport = pdfPage.getViewport({ scale: 1 });
  const footerLines =
    pageNumber <= 2 || pageNumber >= totalPages - 1
      ? extractBottomFooterLines(positioned, viewport.height)
      : [];
  const pipeParsed = buildPipeDelimitedPage(positioned);
  if (pipeParsed) {
    const q = assessPageTextQuality(pipeParsed.lines.join('\n'));
    if (q.isAcceptable) {
      return {
        pageNumber,
        hasHeaderImage,
        footerLines,
        acceptedPage: makeStaticPage(pageNumber, pipeParsed.lines, pipeParsed.rows, false, hasHeaderImage, q.validRatio, footerLines),
        boundaries: fallbackBoundaries,
      };
    }
  }
  const geo = extractGeometricTablePage(positioned, fallbackBoundaries);
  const q = assessPageTextQuality(geo.page.lines.join('\n'));
  if (q.isAcceptable) {
    return {
      pageNumber,
      hasHeaderImage,
      footerLines,
      acceptedPage: { pageNumber, ...geo.page, footerLines, usedOcr: false, hasHeaderImage, validRatio: q.validRatio },
      boundaries: geo.boundaries,
    };
  }
  return { pageNumber, hasHeaderImage, footerLines, acceptedPage: null, boundaries: geo.boundaries };
}

async function runOcrForPendingPages(
  pending: TextPassPage[],
  bytes: Uint8Array,
  ocrRunner: OcrRunner,
  options: { hasCustomRunner: boolean; onProgress?: ((done: number, total: number) => void) | undefined; deadlineMs?: number | undefined },
): Promise<Map<number, RawExtractedPage>> {
  const out = new Map<number, RawExtractedPage>();
  if (pending.length === 0) return out;
  const localAvailable = options.hasCustomRunner || (await hasLocalTesseractBinary());
  if (!options.hasCustomRunner && !localAvailable && !isGeminiVisionConfigured()) {
    throw new Error('طبقة النص تالفة ولا يتوفر محرك OCR محلي أو إعداد الرؤية السحابية (يحتاج معالجة OCR / مراجعة)');
  }
  if (!localAvailable && pending.length > EXTRACTION_LIMITS.MAX_CLOUD_OCR_PAGES) {
    throw new Error(
      `يتطلب الكشف معالجة بصرية لعدد ${pending.length} صفحة تتجاوز سقف الدفعة السحابية (${EXTRACTION_LIMITS.MAX_CLOUD_OCR_PAGES} صفحة) — يحتاج معالجة OCR محلية`,
    );
  }
  const deadlineAt = options.deadlineMs ? Date.now() + options.deadlineMs : null;
  let cursor = 0;
  let completed = 0;
  const worker = async (): Promise<void> => {
    while (cursor < pending.length) {
      if (deadlineAt !== null && Date.now() > deadlineAt) throw new Error('تجاوزت معالجة OCR المهلة الزمنية المحددة للكتالوج');
      const item = pending[cursor++];
      if (!item) continue;
      const text = await ocrRunner({ pageNumber: item.pageNumber, pdfBytes: bytes, imageBytesList: [] });
      const parsed = parseOcrText(text);
      const q = assessPageTextQuality(parsed.lines.join('\n'));
      out.set(item.pageNumber, makeStaticPage(item.pageNumber, parsed.lines, parsed.rows, true, item.hasHeaderImage, q.validRatio, item.footerLines));
      completed += 1;
      options.onProgress?.(completed, pending.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(EXTRACTION_LIMITS.OCR_CONCURRENCY, pending.length) }, () => worker()));
  return out;
}

async function enrichHeaderMetadataIfNeeded(
  pages: RawExtractedPage[],
  bytes: Uint8Array,
  filename: string,
  pdfInfo: PdfDocumentMetadata | null,
  customHeaderRunner?: HeaderMetadataOcrRunner,
): Promise<{ supplier: string | null; issuedAt: string | null; confidence: number } | null> {
  const preMeta = extractFirstPageMetadata(pages, { filename, pdfInfo });
  const needsHeaderCheck = preMeta.rawSupplierName === null || preMeta.issuedAt === null || preMeta.supplierSource === 'filename-fallback';
  if (!needsHeaderCheck) return null;
  const hasVisualSignal = Boolean(pages[0]?.hasHeaderImage) || Boolean(pages[0]?.usedOcr) || preMeta.rawSupplierName === null;
  if (!hasVisualSignal) return null;
  const res = await extractHeaderMetadataWithFallback({
    pdfBytes: bytes,
    filename,
    ...(customHeaderRunner ? { customRunner: customHeaderRunner } : {}),
  });
  if (!res) return null;
  return { supplier: res.supplierName, issuedAt: res.issuedAt, confidence: res.confidence };
}

export interface PdfParseOptions {
  filename?: string | undefined;
  hasCustomOcrRunner?: boolean | undefined;
  headerMetadataOcrRunner?: HeaderMetadataOcrRunner | undefined;
  onOcrProgress?: ((done: number, total: number) => void) | undefined;
  ocrDeadlineMs?: number | undefined;
}

async function inspectAndMergePdfPages(doc: pdfjs.PDFDocumentProxy, bytes: Uint8Array, ocrRunner: OcrRunner, options: PdfParseOptions): Promise<RawExtractedPage[]> {
  if (doc.numPages > EXTRACTION_LIMITS.MAX_PAGES) throw new Error(`تجاوز الملف الحد الأقصى للصفحات (${EXTRACTION_LIMITS.MAX_PAGES})`);
  const inspected: TextPassPage[] = [];
  let boundaries: ColumnBoundary[] | null = null;
  for (let pageNo = 1; pageNo <= doc.numPages; pageNo += 1) {
    const pass = await inspectTextLayerPage(doc, pageNo, doc.numPages, boundaries);
    boundaries = pass.boundaries;
    inspected.push(pass);
  }
  const ocrPages = await runOcrForPendingPages(inspected.filter((p) => p.acceptedPage === null), bytes, ocrRunner, {
    hasCustomRunner: Boolean(options.hasCustomOcrRunner),
    onProgress: options.onOcrProgress,
    deadlineMs: options.ocrDeadlineMs,
  });
  return inspected.map((item) => item.acceptedPage ?? ocrPages.get(item.pageNumber)).filter((p): p is RawExtractedPage => Boolean(p));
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
    const pages = await inspectAndMergePdfPages(doc, bytes, ocrRunner, options);
    const totalRows = pages.reduce((sum, p) => sum + p.rows.length, 0);
    if (totalRows > EXTRACTION_LIMITS.MAX_ROWS) throw new Error(`تجاوز الملف الحد الأقصى المسموح للصفوف (${EXTRACTION_LIMITS.MAX_ROWS})`);
    const headerMeta = await enrichHeaderMetadataIfNeeded(pages, bytes, options.filename ?? '', pdfInfo, options.headerMetadataOcrRunner);
    return {
      pages, engineUsed: 'ts-v2-geometric', filename: options.filename, pdfInfo,
      headerSupplierOverride: headerMeta?.supplier ?? null,
      headerIssuedAtOverride: headerMeta?.issuedAt ?? null,
      headerMetadataConfidence: headerMeta?.confidence,
    };
  } finally {
    await loadingTask.destroy();
  }
}
