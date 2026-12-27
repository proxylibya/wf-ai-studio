import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractLibyanPhonesFromText } from '../domain/metadata-layers';
import { decodePrintPdfText } from '../domain/pdf-font-decoder';
import { joinCellTokensRtl, type PositionedToken } from '../domain/rtl-bidi';
import { hasGarbledHeaderLines, normalizeDigitsAndSpaces } from '../domain/text-quality';
import type { PdfDocumentMetadata, RawExtractedPage } from '../domain/types';
import { extractPdfDocMetadata } from './pdf-cropper';

export interface PdfHeaderZoneInspection {
  hasHeaderImage: boolean;
  headerFingerprint: string | null;
  imageCountInHeader: number;
}

export interface StageOneInspectionResult {
  firstPage: RawExtractedPage | null;
  lastPageFooterLines: string[];
  pdfInfo: PdfDocumentMetadata | null;
  hasHeaderImage: boolean;
  headerFingerprint: string | null;
  headerPhones: string[];
  headerGarbled: boolean;
}

type Matrix6 = [number, number, number, number, number, number];

const IDENTITY_MATRIX: Matrix6 = [1, 0, 0, 1, 0, 0];

function multiplyMatrix(m1: Matrix6, m2: Matrix6): Matrix6 {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function hashImageObject(page: pdfjs.PDFPageProxy, objName: string, w: number, h: number): string {
  const hash = crypto.createHash('sha256');
  hash.update(`hdr:${Math.round(w)}x${Math.round(h)}:`);
  try {
    const obj: unknown = page.objs.has(objName) ? page.objs.get(objName) : null;
    if (obj && typeof obj === 'object') {
      const rec = obj as { data?: unknown; width?: unknown; height?: unknown; kind?: unknown };
      hash.update(`${String(rec.width ?? '')}x${String(rec.height ?? '')}k${String(rec.kind ?? '')}:`);
      if (rec.data instanceof Uint8Array || rec.data instanceof Uint8ClampedArray) {
        const view = rec.data.byteLength > 65536 ? rec.data.subarray(0, 65536) : rec.data;
        hash.update(view);
        return hash.digest('hex').slice(0, 24);
      }
    }
  } catch {
    // Fallback to geometry signature when object bytes are unavailable.
  }
  hash.update(`name:${objName}`);
  return hash.digest('hex').slice(0, 24);
}

interface HeaderCandidateImage {
  fingerprint: string;
  area: number;
  width: number;
  height: number;
}

function recordHeaderImageCandidate(
  page: pdfjs.PDFPageProxy,
  objName: string,
  ctm: Matrix6,
  pageHeight: number,
  out: HeaderCandidateImage[],
): void {
  const imgW = Math.hypot(ctm[0], ctm[1]);
  const imgH = Math.hypot(ctm[2], ctm[3]);
  const yTop = ctm[5] + imgH;
  const isInTopHeader = yTop >= pageHeight * 0.72 && imgH < pageHeight * 0.42;
  if (!isInTopHeader || imgW < 40 || imgH < 18) return;
  out.push({
    fingerprint: hashImageObject(page, objName, imgW, imgH),
    area: imgW * imgH,
    width: imgW,
    height: imgH,
  });
}

export async function inspectPdfPageHeaderZone(
  page: pdfjs.PDFPageProxy,
  pageHeight: number,
): Promise<PdfHeaderZoneInspection> {
  try {
    const opList = await page.getOperatorList();
    let ctm: Matrix6 = [...IDENTITY_MATRIX];
    const stack: Matrix6[] = [];
    const candidates: HeaderCandidateImage[] = [];
    for (let i = 0; i < opList.fnArray.length; i += 1) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i] as unknown[];
      if (fn === pdfjs.OPS.save) {
        stack.push([...ctm]);
      } else if (fn === pdfjs.OPS.restore) {
        ctm = stack.pop() ?? [...IDENTITY_MATRIX];
      } else if (fn === pdfjs.OPS.transform && Array.isArray(args) && args.length >= 6) {
        const m: Matrix6 = [Number(args[0]), Number(args[1]), Number(args[2]), Number(args[3]), Number(args[4]), Number(args[5])];
        ctm = multiplyMatrix(ctm, m);
      } else if (fn === pdfjs.OPS.paintImageXObject && typeof args[0] === 'string') {
        recordHeaderImageCandidate(page, args[0], ctm, pageHeight, candidates);
      } else if (fn === pdfjs.OPS.paintInlineImageXObject && args[0] && typeof args[0] === 'object') {
        const inlineObj = args[0] as { width?: number; height?: number };
        recordHeaderImageCandidate(page, `inline-${inlineObj.width ?? 0}x${inlineObj.height ?? 0}`, ctm, pageHeight, candidates);
      }
    }
    if (candidates.length === 0) {
      return { hasHeaderImage: false, headerFingerprint: null, imageCountInHeader: 0 };
    }
    candidates.sort((a, b) => b.area - a.area);
    const primary = candidates[0];
    return {
      hasHeaderImage: true,
      headerFingerprint: primary?.fingerprint ?? null,
      imageCountInHeader: candidates.length,
    };
  } catch {
    return { hasHeaderImage: false, headerFingerprint: null, imageCountInHeader: 0 };
  }
}

function toPositionedTokens(rawItems: unknown[]): PositionedToken[] {
  const out: PositionedToken[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const c = entry as { str?: unknown; transform?: unknown; width?: unknown };
    if (typeof c.str !== 'string' || !Array.isArray(c.transform)) continue;
    if (c.str.trim().length === 0) continue;
    out.push({
      str: decodePrintPdfText(c.str),
      x: Number(c.transform[4] ?? 0),
      y: Number(c.transform[5] ?? 0),
      width: typeof c.width === 'number' ? c.width : 0,
    });
  }
  return out;
}

export function buildLineBands(tokens: PositionedToken[], raw: boolean): string[] {
  const sorted = [...tokens].sort((a, b) => b.y - a.y || a.x - b.x);
  const bands: PositionedToken[][] = [];
  for (const tok of sorted) {
    const last = bands[bands.length - 1];
    if (last?.[0] && Math.abs(last[0].y - tok.y) <= 4.5) last.push(tok);
    else bands.push([tok]);
  }
  if (raw) {
    return bands
      .map((band) => [...band].sort((a, b) => a.x - b.x).map((t) => t.str).join(' ').trim())
      .filter((line) => line.length > 0);
  }
  return bands.map((b) => joinCellTokensRtl(b)).filter((line) => line.length > 0);
}

function extractFooterLinesFromTokens(tokens: PositionedToken[], pageHeight: number): string[] {
  const cutoffY = Math.min(pageHeight * 0.1, 72);
  const bottom = tokens.filter((t) => t.y <= cutoffY);
  return buildLineBands(bottom, false);
}

function ensureWorkerUrl(): string {
  const pdfjsRoot = path.join(process.cwd(), 'node_modules', 'pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(pdfjsRoot, 'legacy', 'build', 'pdf.worker.mjs')).href;
  return pathToFileURL(path.join(pdfjsRoot, 'standard_fonts') + path.sep).href;
}

async function readStageOnePages(doc: pdfjs.PDFDocumentProxy, pdfInfo: PdfDocumentMetadata | null): Promise<StageOneInspectionResult> {
  const p1 = await doc.getPage(1);
  const vp1 = p1.getViewport({ scale: 1 });
  const headerZone = await inspectPdfPageHeaderZone(p1, vp1.height);
  const tokens1 = toPositionedTokens((await p1.getTextContent()).items);
  const rawLines = buildLineBands(tokens1, true);
  const cleanLines = rawLines.map(normalizeDigitsAndSpaces).filter((l) => l.length > 0);
  const footerLines = extractFooterLinesFromTokens(tokens1, vp1.height);
  let lastPageFooterLines: string[] = [];
  if (doc.numPages > 1) {
    const pLast = await doc.getPage(doc.numPages);
    const vpLast = pLast.getViewport({ scale: 1 });
    lastPageFooterLines = extractFooterLinesFromTokens(toPositionedTokens((await pLast.getTextContent()).items), vpLast.height);
  }
  const headerGarbled = hasGarbledHeaderLines(rawLines);
  const headerPhones = extractLibyanPhonesFromText([...rawLines.slice(0, 14), ...footerLines].join('\n'));
  const firstPage: RawExtractedPage = {
    pageNumber: 1,
    lines: cleanLines,
    rawLines,
    footerLines,
    rows: [],
    usedOcr: false,
    hasHeaderImage: headerZone.hasHeaderImage,
    headerGarbled,
    headerFingerprint: headerZone.headerFingerprint,
    headerPhones,
  };
  return { firstPage, lastPageFooterLines, pdfInfo, hasHeaderImage: headerZone.hasHeaderImage, headerFingerprint: headerZone.headerFingerprint, headerPhones, headerGarbled };
}

export async function inspectPdfHeaderSignals(bytes: Uint8Array): Promise<StageOneInspectionResult> {
  const standardFontDataUrl = ensureWorkerUrl();
  const pdfInfo = await extractPdfDocMetadata(bytes);
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    useSystemFonts: false,
    disableFontFace: true,
    standardFontDataUrl,
  });
  const doc = await loadingTask.promise;
  try {
    return await readStageOnePages(doc, pdfInfo);
  } finally {
    await loadingTask.destroy();
  }
}
