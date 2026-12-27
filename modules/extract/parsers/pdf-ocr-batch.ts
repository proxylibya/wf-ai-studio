import { EXTRACTION_LIMITS } from '../../../shared/constants';
import { assessPageTextQuality, normalizeDigitsAndSpaces } from '../domain/text-quality';
import type { OcrRunner, RawExtractedPage } from '../domain/types';
import { isGeminiVisionConfigured } from './gemini-vision-ocr';
import { hasLocalTesseractBinary } from './ocr-runner';
import { createPdfPageSlicer } from './pdf-cropper';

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

type PageSliceFn = ((pageNumber: number) => Promise<Uint8Array>) | null;

function splitDelimitedLine(line: string): string[] {
  if (line.includes('|')) return line.split('|').map(normalizeDigitsAndSpaces).filter(Boolean);
  if (line.includes('\t')) return line.split('\t').map(normalizeDigitsAndSpaces).filter(Boolean);
  return line.split(/\s{2,}/).map(normalizeDigitsAndSpaces).filter(Boolean);
}

function buildOcrPage(item: OcrPendingPage, text: string): RawExtractedPage {
  const lines = text.split(/\r?\n/).map(normalizeDigitsAndSpaces).filter(Boolean);
  const rows = lines.map(splitDelimitedLine).filter((r) => r.length > 0);
  const q = assessPageTextQuality(lines.join('\n'));
  return {
    pageNumber: item.pageNumber,
    lines,
    ...(item.footerLines.length > 0 ? { footerLines: item.footerLines } : {}),
    rows,
    usedOcr: true,
    hasHeaderImage: item.hasHeaderImage,
    validRatio: q.validRatio,
    rawRowTexts: rows.map((r) => r.join(' | ')),
    mergedCounts: rows.map(() => 1),
  };
}

function buildPartialWarning(reason: string, skippedCount: number): string {
  return `تم استخراج الصفوف المتاحة جزئياً وتخطي ${skippedCount} صفحة بحاجة لمعالجة OCR/مراجعة: ${reason}`;
}

function computeEffectiveDeadlineMs(pageCount: number, baseDeadlineMs?: number): number {
  const waves = Math.max(1, Math.ceil(pageCount / EXTRACTION_LIMITS.OCR_CONCURRENCY));
  const scaled = waves * EXTRACTION_LIMITS.OCR_PER_PAGE_BUDGET_MS;
  return Math.min(EXTRACTION_LIMITS.MAX_OCR_DEADLINE_MS, Math.max(baseDeadlineMs ?? 60_000, scaled));
}

async function resolveOcrPlan(
  pending: OcrPendingPage[],
  hasCustomRunner: boolean,
): Promise<{
  unavailableReason: string | null;
  toProcess: OcrPendingPage[];
  capSkippedCount: number;
  capWarning: string | null;
}> {
  const localAvailable = hasCustomRunner || (await hasLocalTesseractBinary());
  if (!hasCustomRunner && !localAvailable && !isGeminiVisionConfigured()) {
    return {
      unavailableReason: 'طبقة النص تالفة ولا يتوفر محرك OCR محلي أو إعداد الرؤية السحابية (يحتاج معالجة OCR / مراجعة)',
      toProcess: [],
      capSkippedCount: pending.length,
      capWarning: null,
    };
  }
  const limit = EXTRACTION_LIMITS.MAX_CLOUD_OCR_PAGES;
  if (!localAvailable && pending.length > limit) {
    const capSkippedCount = pending.length - limit;
    return {
      unavailableReason: null,
      toProcess: pending.slice(0, limit),
      capSkippedCount,
      capWarning: `تمت معالجة أول ${limit} صفحة سحابياً وتخطي ${capSkippedCount} صفحة إضافية تتجاوز سقف الدفعة السحابية (${limit} صفحة) — تحتاج معالجة OCR محلية`,
    };
  }
  return { unavailableReason: null, toProcess: pending, capSkippedCount: 0, capWarning: null };
}

async function initPageSlicer(bytes: Uint8Array, hasCustomRunner: boolean): Promise<PageSliceFn> {
  if (hasCustomRunner) return null;
  try {
    const slicer = await createPdfPageSlicer(bytes);
    return slicer.slicePage;
  } catch {
    return null;
  }
}

async function runOcrWorkerLoop(
  bytes: Uint8Array,
  ocrRunner: OcrRunner,
  slicePage: PageSliceFn,
  state: {
    fatal: OcrFatalState;
    out: Map<number, RawExtractedPage>;
    deadlineAt: number;
    nextIndex: () => OcrPendingPage | undefined;
    markCompleted: () => void;
  },
): Promise<void> {
  while (!state.fatal.hasError) {
    if (Date.now() > state.deadlineAt) {
      state.fatal.hasError = true;
      state.fatal.error = new Error('تجاوزت معالجة OCR المهلة الزمنية المحددة للكتالوج');
      return;
    }
    const item = state.nextIndex();
    if (!item) return;
    try {
      const preSlicedPdfBytes = slicePage ? await slicePage(item.pageNumber) : undefined;
      const text = await ocrRunner({
        pageNumber: item.pageNumber,
        pdfBytes: bytes,
        ...(preSlicedPdfBytes ? { preSlicedPdfBytes } : {}),
        imageBytesList: [],
      });
      state.out.set(item.pageNumber, buildOcrPage(item, text));
      state.markCompleted();
    } catch (err: unknown) {
      state.fatal.hasError = true;
      state.fatal.error = err;
      return;
    }
  }
}

async function runBatchChunk(
  chunk: OcrPendingPage[],
  bytes: Uint8Array,
  ocrRunner: OcrRunner,
  slicePage: PageSliceFn,
  shared: {
    fatal: OcrFatalState;
    out: Map<number, RawExtractedPage>;
    deadlineAt: number;
    markCompleted: () => void;
  },
): Promise<void> {
  let cursor = 0;
  const workerCount = Math.min(EXTRACTION_LIMITS.OCR_CONCURRENCY, chunk.length);
  await Promise.all(
    Array.from({ length: workerCount }, () =>
      runOcrWorkerLoop(bytes, ocrRunner, slicePage, {
        ...shared,
        nextIndex: () => chunk[cursor++],
      }),
    ),
  );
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
  const plan = await resolveOcrPlan(pending, options.hasCustomRunner);
  if (plan.unavailableReason) {
    if (hasSavedText) return { pages: out, warning: buildPartialWarning(plan.unavailableReason, pending.length), skippedCount: pending.length };
    throw new Error(plan.unavailableReason);
  }
  const slicePage = await initPageSlicer(bytes, options.hasCustomRunner);
  const fatal: OcrFatalState = { hasError: false, error: null };
  const deadlineAt = Date.now() + computeEffectiveDeadlineMs(plan.toProcess.length, options.deadlineMs);
  let completed = 0;
  const markCompleted = () => {
    completed += 1;
    options.onProgress?.(completed, plan.toProcess.length);
  };
  for (let i = 0; i < plan.toProcess.length && !fatal.hasError; i += EXTRACTION_LIMITS.OCR_BATCH_SIZE) {
    const chunk = plan.toProcess.slice(i, i + EXTRACTION_LIMITS.OCR_BATCH_SIZE);
    await runBatchChunk(chunk, bytes, ocrRunner, slicePage, { fatal, out, deadlineAt, markCompleted });
  }
  if (fatal.hasError) {
    const skippedCount = Math.max(0, pending.length - out.size);
    const reason = fatal.error instanceof Error ? fatal.error.message : String(fatal.error);
    if (hasSavedText || out.size > 0) return { pages: out, warning: buildPartialWarning(reason, skippedCount), skippedCount };
    throw fatal.error;
  }
  return { pages: out, warning: plan.capWarning, skippedCount: plan.capSkippedCount };
}
