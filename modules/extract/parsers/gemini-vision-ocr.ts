import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { getEnv } from '../../../shared/env';
import { createLogger } from '../../../shared/logger';
import type { HeaderOcrMetadataResult } from '../domain/types';

const logger = createLogger('extract-gemini-vision');
const MAX_RETRY_ATTEMPTS = 2;
const PER_CALL_TIMEOUT_MS = 25_000;

async function withTimeout<T>(label: string, ms: number, promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`DEADLINE_EXCEEDED: تجاوزت مهلة ${label} (${Math.round(ms / 1000)} ث)`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const PageVisionResponseSchema = z.object({
  headerLines: z.array(z.string()).default([]),
  footerLines: z.array(z.string()).default([]),
  rows: z.array(z.array(z.string())).default([]),
});

const HeaderVisionResponseSchema = z.object({
  supplierName: z.string().nullable().default(null),
  issuedAt: z.string().nullable().default(null),
  confidence: z.number().min(0).max(1).default(0),
});

const PAGE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    headerLines: { type: 'array', items: { type: 'string' } },
    footerLines: { type: 'array', items: { type: 'string' } },
    rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
  },
  required: ['headerLines', 'footerLines', 'rows'],
} as const;

const HEADER_JSON_SCHEMA = {
  type: 'object',
  properties: {
    supplierName: { type: 'string', nullable: true },
    issuedAt: { type: 'string', nullable: true },
    confidence: { type: 'number' },
  },
  required: ['supplierName', 'issuedAt', 'confidence'],
} as const;

export function isGeminiVisionConfigured(): boolean {
  return getEnv().GEMINI_API_KEY.trim().length > 0;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getEnv().GEMINI_API_KEY.trim();
  if (!apiKey) {
    throw new Error('خدمة الرؤية السحابية غير مفعلة على الخادم (مفتاح GEMINI_API_KEY غير مضبوط)');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isDailyQuotaExhausted(msg: string): boolean {
  return /(?:per\s*day|daily\s*quota|free\s*tier|limit:\s*\d+\s*requests\s*per\s*day)/i.test(msg);
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (isDailyQuotaExhausted(msg)) return false;
  return /(?:429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|ECONNRESET|ETIMEDOUT)/i.test(msg);
}

function mapGeminiVisionError(err: unknown, contextLabel: string): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(msg)) {
    return new Error(`تعذر تشغيل الرؤية السحابية (${contextLabel}): مفتاح الخدمة غير صالح أو مرفوض`);
  }
  if (isDailyQuotaExhausted(msg) || /RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return new Error(`تم استنفاد حصة الرؤية السحابية (${contextLabel}) — يحتاج الملف معالجة OCR محلية أو مراجعة لاحقة`);
  }
  return new Error(`فشل البديل البصري السحابي (${contextLabel}): ${msg.slice(0, 120)}`);
}

async function runWithBackoff<T>(contextLabel: string, fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt += 1) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      if (!isRetryableError(err) || attempt === MAX_RETRY_ATTEMPTS) {
        logger.warn('Gemini vision call failed', { contextLabel, attempt, error: String(err) });
        throw mapGeminiVisionError(err, contextLabel);
      }
      const delayMs = 600 * Math.pow(3, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw mapGeminiVisionError(lastError, contextLabel);
}

function toBase64Pdf(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

function safeParseVisionJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  if (!trimmed) return {};
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as unknown;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function formatVisionRowsAsText(parsed: z.infer<typeof PageVisionResponseSchema>): string {
  const rowLines = parsed.rows
    .map((cells) => cells.map((c) => c.trim()).join(' | ').trim())
    .filter((line) => line.length > 0);
  const lines = [...parsed.headerLines.map((l) => l.trim()), ...rowLines, ...parsed.footerLines.map((l) => l.trim())];
  return lines.filter((l) => l.length > 0).join('\n');
}

export async function extractPdfPageViaGeminiVision(input: {
  pageNumber: number;
  pagePdfBytes: Uint8Array;
}): Promise<string> {
  const ai = getGeminiClient();
  const prompt = [
    'اقرأ صفحة كتالوج قطع غيار السيارات هذه بدقة تامة.',
    'أخرج صفوف الجدول كما هي في rows بالترتيب من اليمين إلى اليسار أو بحسب أعمدة الجدول دون اختلاق أي بيانات.',
    'ضع سطور الترويسة فوق الجدول في headerLines وسطور التذييل/التاريخ أسفل الجدول في footerLines.',
  ].join(' ');
  const raw = await runWithBackoff(`صفحة ${input.pageNumber}`, async () => {
    const interaction = await withTimeout(
      `صفحة ${input.pageNumber}`,
      PER_CALL_TIMEOUT_MS,
      ai.interactions.create({
        model: getEnv().GEMINI_OCR_MODEL,
        input: [
          { type: 'document', mime_type: 'application/pdf', data: toBase64Pdf(input.pagePdfBytes) },
          { type: 'text', text: prompt },
        ],
        system_instruction: 'أنت محرك OCR دقيق لجداول قطع غيار السيارات العربية والإنجليزية. أرجع JSON فقط دون شرح.',
        generation_config: { thinking_level: 'minimal' },
        response_format: { type: 'text', mime_type: 'application/json', schema: PAGE_JSON_SCHEMA },
        store: false,
      }),
    );
    return interaction.output_text?.trim() ?? '';
  });
  const parsedJson = safeParseVisionJson(raw);
  const parsed = parsedJson === null ? null : PageVisionResponseSchema.safeParse(parsedJson);
  if (!parsed || !parsed.success) {
    throw new Error(`استجابة الرؤية السحابية للصفحة ${input.pageNumber} غير صالحة`);
  }
  const formatted = formatVisionRowsAsText(parsed.data);
  if (!formatted) {
    throw new Error(`لم تستخرج الرؤية السحابية نصاً من الصفحة ${input.pageNumber}`);
  }
  return formatted;
}

export async function extractHeaderMetadataViaGeminiVision(input: {
  croppedPdfBytes: Uint8Array;
  filename: string;
}): Promise<HeaderOcrMetadataResult | null> {
  if (!isGeminiVisionConfigured()) return null;
  const ai = getGeminiClient();
  const prompt = [
    'الصفحة 1 هي الجزء العلوي (الترويسة والشعار) والصفحة 2 هي التذييل السفلي لكتالوج قطع غيار.',
    'استخرج فقط اسم الشركة/المحل المورد الحقيقي في supplierName (وتجاهل العناوين العامة مثل قائمة الأسعار أو كشف أسعار أو رؤوس الجداول أو أرقام الهواتف فقط).',
    'واستخرج تاريخ الطباعة أو الإصدار بصيغة YYYY-MM-DD في issuedAt إن وُجد.',
  ].join(' ');
  const raw = await runWithBackoff('ترويسة الصفحة الأولى', async () => {
    const interaction = await withTimeout(
      'ترويسة الصفحة الأولى',
      PER_CALL_TIMEOUT_MS,
      ai.interactions.create({
        model: getEnv().GEMINI_OCR_MODEL,
        input: [
          { type: 'document', mime_type: 'application/pdf', data: toBase64Pdf(input.croppedPdfBytes) },
          { type: 'text', text: prompt },
        ],
        system_instruction: 'استخرج اسم الشركة الموردة وتاريخ الإصدار بدقة. إن لم يظهر اسم شركة واضح فأرجع null.',
        generation_config: { thinking_level: 'minimal' },
        response_format: { type: 'text', mime_type: 'application/json', schema: HEADER_JSON_SCHEMA },
        store: false,
      }),
    );
    return interaction.output_text?.trim() ?? '';
  });
  const parsedJson = safeParseVisionJson(raw);
  if (parsedJson === null) return null;
  const parsed = HeaderVisionResponseSchema.safeParse(parsedJson);
  if (!parsed.success) return null;
  return {
    supplierName: parsed.data.supplierName?.trim() || null,
    issuedAt: parsed.data.issuedAt?.trim() || null,
    confidence: parsed.data.confidence,
  };
}
