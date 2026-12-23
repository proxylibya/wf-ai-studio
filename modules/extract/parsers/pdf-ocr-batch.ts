import { EXTRACTION_LIMITS } from '../../../shared/constants';
import { assessPageTextQuality, normalizeDigitsAndSpaces } from '../domain/text-quality';
import type { OcrRunner, RawExtractedPage } from '../domain/types';
import { isGeminiVisionConfigured } from './gemini-vision-ocr';
import { hasLocalTesseractBinary } from './ocr-runner';

export interface OcrPendingPage {
  pageNumber: number;
  hasHeaderImage: boolean;
  footerLines: string[];
}

export interface OcrBatchResult {
  pages: Map<number, RawExtractedPage>;
  warning: string | null;
  skippedCount: number;
}

interface OcrFatalState {
  hasError: boolean;
  error: unknown;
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

function parseOcrText(ocrText: string): { lines: string[]; rows: string[][] } {
  const lines = ocrText.split(/\r?\n/).map(normalizeDigitsAndSpaces).filter((l) => l.length > 0);
  const rows = lines.map(splitDelimitedLine).filter((r) => r.length > 0);
  return { lines, rows };
}

function buildOcrPage(item: OcrPendingPage, text: string): RawExtractedPage {
  const parsed = parseOcrText(text);
  const q = assessPageTextQuality(parsed.lines.join('\n'));
  return {
    pageNumber: item.pageNumber,
    lines: parsed.lines,
    ...(item.footerLines.length > 0 ? { footerLines: item.footerLines } : {}),
    rows: parsed.rows,
    usedOcr: true,
    hasHeaderImage: item.hasHeaderImage,
    validRatio: q.validRatio,
    rawRowTexts: parsed.rows.map((r) => r.join(' | ')),
    mergedCounts: parsed.rows.map(() => 1),
  };
}

async function checkOcrAvailability(pendingCount: number, hasCustomRunner: boolean): Promise<string | null> {
  const localAvailable = hasCustomRunner || (await hasLocalTesseractBinary());
  if (!hasCustomRunner && !localAvailable && !isGeminiVisionConfigured()) {
    return 'طبقة النص تالفة ولا يتوفر محرك OCR محلي أو إعداد الرؤية السحابية (يحتاج معالجة OCR / مراجعة)';
  }
  if (!localAvailable && pendingCount > EXTRACTION_LIMITS.MAX_CLOUD_OCR_PAGES) {
    return `يتطلب الكشف معالجة بصرية لعدد ${pendingCount} صفحة تتجاوز سقف الدفعة السحابية (${EXTRACTION_LIMITS.MAX_CLOUD_OCR_PAGES} صفحة) — يحتاج معالجة OCR محلية`;
  }
  return null;
}

async function runOcrWorkerLoop(
  pending: OcrPendingPage[],
  bytes: Uint8Array,
  ocrRunner: OcrRunner,
  state: {
    fatal: OcrFatalState;
    out: Map<number, RawExtractedPage>;
    deadlineAt: number | null;
    nextIndex: () => OcrPendingPage | undefined;
    markCompleted: () => void;
  },
): Promise<void> {
  while (!state.fatal.hasError) {
    if (state.deadlineAt !== null && Date.now() > state.deadlineAt) {
      state.fatal.hasError = true;
      state.fatal.error = new Error('تجاوزت معالجة OCR المهلة الزمنية المحددة للكتالوج');
      return;
    }
    const item = state.nextIndex();
    if (!item) return;
    try {
      const text = await ocrRunner({ pageNumber: item.pageNumber, pdfBytes: bytes, imageBytesList: [] });
      state.out.set(item.pageNumber, buildOcrPage(item, text));
      state.markCompleted();
    } catch (err: unknown) {
      state.fatal.hasError = true;
      state.fatal.error = err;
      return;
    }
  }
}

function buildPartialWarning(reason: string, skippedCount: number): string {
  return `تم استخراج الصفوف المتاحة جزئياً وتخطي ${skippedCount} صفحة بحاجة لمعالجة OCR/مراجعة: ${reason}`;
}

export async function runOcrForPendingPages(
  pending: OcrPendingPage[],
  bytes: Uint8Array,
  ocrRunner: OcrRunner,
  options: {
    hasCustomRunner: boolean;
    acceptedTextPagesCount?: number | undefined;
    onProgress?: ((done: number, total: number) => void) | undefined;
    deadlineMs?: number | undefined;
  },
): Promise<OcrBatchResult> {
  const out = new Map<number, RawExtractedPage>();
  if (pending.length === 0) return { pages: out, warning: null, skippedCount: 0 };
  const hasSavedText = (options.acceptedTextPagesCount ?? 0) > 0;
  const unavailableReason = await checkOcrAvailability(pending.length, options.hasCustomRunner);
  if (unavailableReason) {
    if (hasSavedText) return { pages: out, warning: buildPartialWarning(unavailableReason, pending.length), skippedCount: pending.length };
    throw new Error(unavailableReason);
  }
  const fatal: OcrFatalState = { hasError: false, error: null };
  const deadlineAt = options.deadlineMs ? Date.now() + options.deadlineMs : null;
  let cursor = 0;
  let completed = 0;
  const workerCount = Math.min(EXTRACTION_LIMITS.OCR_CONCURRENCY, pending.length);
  await Promise.all(Array.from({ length: workerCount }, () => runOcrWorkerLoop(pending, bytes, ocrRunner, {
    fatal, out, deadlineAt, nextIndex: () => pending[cursor++],
    markCompleted: () => { completed += 1; options.onProgress?.(completed, pending.length); },
  })));
  if (fatal.hasError) {
    const skippedCount = Math.max(0, pending.length - out.size);
    const reason = fatal.error instanceof Error ? fatal.error.message : String(fatal.error);
    if (hasSavedText || out.size > 0) return { pages: out, warning: buildPartialWarning(reason, skippedCount), skippedCount };
    throw fatal.error;
  }
  return { pages: out, warning: null, skippedCount: 0 };
}
