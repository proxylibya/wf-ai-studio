import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { EXTRACTION_LIMITS } from '../../../shared/constants';
import { assessPageTextQuality, normalizeDigitsAndSpaces } from '../domain/text-quality';
import type { ExtractedCatalogData, OcrRunner, RawExtractedPage } from '../domain/types';

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

let workerConfigured = false;

function ensurePdfWorker(): void {
  if (workerConfigured) return;
  const workerPath = path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
  workerConfigured = true;
}

function splitLineIntoCells(line: string): string[] {
  if (line.includes('|')) {
    return line.split('|').map((c) => normalizeDigitsAndSpaces(c)).filter((c) => c.length > 0);
  }
  if (line.includes('\t')) {
    return line.split('\t').map((c) => normalizeDigitsAndSpaces(c)).filter((c) => c.length > 0);
  }
  return line.split(/\s{2,}/).map((c) => normalizeDigitsAndSpaces(c)).filter((c) => c.length > 0);
}

function buildRowsFromPositionedItems(items: PositionedTextItem[]): { lines: string[]; rows: string[][] } {
  const bands: PositionedTextItem[][] = [];
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  for (const item of sorted) {
    const lastBand = bands[bands.length - 1];
    if (lastBand?.[0] && Math.abs(lastBand[0].y - item.y) <= 3.5) lastBand.push(item);
    else bands.push([item]);
  }
  const lines: string[] = [];
  const rows: string[][] = [];
  for (const band of bands) {
    band.sort((a, b) => a.x - b.x);
    const joined = band.map((i) => i.str).join(' ');
    const normalizedLine = normalizeDigitsAndSpaces(joined);
    if (!normalizedLine) continue;
    lines.push(normalizedLine);
    if (normalizedLine.includes('|')) {
      rows.push(splitLineIntoCells(normalizedLine));
      continue;
    }
    const cells = groupBandIntoCells(band);
    if (cells.length > 0) rows.push(cells);
  }
  return { lines, rows };
}

function groupBandIntoCells(band: PositionedTextItem[]): string[] {
  const cells: string[] = [];
  let current = '';
  let prevEnd = -Infinity;
  for (const item of band) {
    const text = item.str.trim();
    if (!text) continue;
    if (prevEnd !== -Infinity && item.x - prevEnd > 14 && current.trim().length > 0) {
      cells.push(normalizeDigitsAndSpaces(current));
      current = text;
    } else {
      current = current ? `${current} ${text}` : text;
    }
    prevEnd = item.x + Math.max(item.width, text.length * 4);
  }
  if (current.trim().length > 0) cells.push(normalizeDigitsAndSpaces(current));
  return cells;
}

function extractPositionedItems(rawItems: unknown[]): PositionedTextItem[] {
  const out: PositionedTextItem[] = [];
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

function parseOcrText(ocrText: string): { lines: string[]; rows: string[][] } {
  const lines = ocrText.split(/\r?\n/).map(normalizeDigitsAndSpaces).filter((l) => l.length > 0);
  const rows = lines.map(splitLineIntoCells).filter((r) => r.length > 0);
  return { lines, rows };
}

async function processSinglePdfPage(
  doc: pdfjs.PDFDocumentProxy,
  pageNumber: number,
  bytes: Uint8Array,
  ocrRunner: OcrRunner,
): Promise<RawExtractedPage> {
  const page = await doc.getPage(pageNumber);
  const textContent = await page.getTextContent();
  const positioned = extractPositionedItems(textContent.items);
  const parsed = buildRowsFromPositionedItems(positioned);
  const quality = assessPageTextQuality(parsed.lines.join('\n'));
  if (quality.isAcceptable) {
    return { pageNumber, lines: parsed.lines, rows: parsed.rows, usedOcr: false };
  }
  const ocrText = await ocrRunner({ pageNumber, pdfBytes: bytes, imageBytesList: [] });
  const ocrParsed = parseOcrText(ocrText);
  return { pageNumber, lines: ocrParsed.lines, rows: ocrParsed.rows, usedOcr: true };
}

export async function parsePdfCatalog(bytes: Uint8Array, ocrRunner: OcrRunner): Promise<ExtractedCatalogData> {
  ensurePdfWorker();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    useSystemFonts: false,
    disableFontFace: true,
  });
  const doc = await loadingTask.promise;
  try {
    if (doc.numPages > EXTRACTION_LIMITS.MAX_PAGES) {
      throw new Error(`تجاوز الملف الحد الأقصى للصفحات (${EXTRACTION_LIMITS.MAX_PAGES})`);
    }
    const pages: RawExtractedPage[] = [];
    let totalRows = 0;
    for (let pageNo = 1; pageNo <= doc.numPages; pageNo += 1) {
      const pageData = await processSinglePdfPage(doc, pageNo, bytes, ocrRunner);
      totalRows += pageData.rows.length;
      if (totalRows > EXTRACTION_LIMITS.MAX_ROWS) {
        throw new Error(`تجاوز الملف الحد الأقصى المسموح للصفوف (${EXTRACTION_LIMITS.MAX_ROWS})`);
      }
      pages.push(pageData);
    }
    return { pages };
  } finally {
    await loadingTask.destroy();
  }
}
