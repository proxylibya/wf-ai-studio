import { hasControlOrPuaChars, normalizeArabicSearchKey, normalizeDigitsAndSpaces } from './text-quality';
import type { PdfDocumentMetadata, RawExtractedPage } from './types';

const ARABIC_MONTHS: Record<string, number> = {
  يناير: 1, فبراير: 2, مارس: 3, ابريل: 4, مايو: 5, يونيو: 6,
  يوليو: 7, اغسطس: 8, سبتمبر: 9, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
};

const HEADER_HINTS = [
  'رقم الصنف', 'رمز الصنف', 'اسم الصنف', 'الرقم الاصلي', 'الرقم التجاري',
  'البيان', 'المادة', 'الشركة', 'النوع', 'السعر', 'سعر البيع', 'سعر الخاص',
  'سعر الجملة', 'سعر القطعة', 'الرقم القطعة',
  'نقدي', 'مصرف', 'item', 'price',
];

const GENERIC_TITLE_PATTERNS: RegExp[] = [
  /^(?:قائمه|كشف|جدول|نشره|عرض|ملف|تقرير)\s*(?:ال)?(?:اسعار|اصناف|مواد|قطع|بضاعه|مخزون|بيع)/,
  /^(?:قائمه|كشف|نشره|جدول|ملف|تقرير)\s*(?:كامل|عام|شامل|مفصل|نهائي)(?:\s|$)/,
  /^(?:ال)?(?:اسعار|كتالوج|اصناف|مواد|فهرس|جمله|سعر\s*الجمله|اسعار\s*الجمله|قطاعي)$/,
  /^(?:تاريخ\s*(?:الطباعه|الاصدار|القائمه)|صفحه\s*\d+)/,
  /^(?:price\s*list|catalog|catalogue|quotation|invoice|items?\s*list)\b/i,
];

const REVERSED_ARABIC_TA_MARBUTA_RE = /(?:^|\s)ة[\u0621-\u064a]{2,}/;
const GARBLED_CHARS_RE = /[\u0180-\u02ff\u0900-\u097f\ue000-\uf8ff\ufffd]/;
const SOFTWARE_NOISE_RE = /^(?:crystal\s*reports|phenix|fastreport|microsoft|excel|word|writer|acrobat|user|admin|administrator|owner|hp|dell|lenovo|report|subitem)\b/i;
const PATH_OR_UUID_RE = /(?:[a-z]:\\|\/[a-z0-9_.-]+\/|\.(?:fr3|xlsx?|docx?|pdf)$|[0-9a-f]{8}-[0-9a-f]{4}-)/i;
const PHONE_SEQ_RE = /(?:\+?218[-\s]?|0?9[1-5][-\s]?\d{3}[-\s]?\d{4})/;
const ADDRESS_HINT_RE = /(?:^|\s)(?:شارع|طريق|منطقه|منطقة|حي|السواني|مقابل|بجانب|قرب|بالقرب|السرّاج|السراج|مسجد|ميدان|فندق|محطة|بوابة|الدور|الطابق|رقم\s*\d+)(?:\s|$)/;
const COMPANY_PREFIX_RE = /(?:شركة|مؤسسة|مكتب|معرض|توكيل|الوكيل|محل|محلات|ابوكتيف|مركز|مجموعة|دار|لقطع\s*غيار|لاستيراد|لإستيراد)/;

export function looksLikeTableHeader(line: string): boolean {
  const key = normalizeArabicSearchKey(line)
    .replace(/االصل/g, 'الاصلي')
    .replace(/الاصليي/g, 'الاصلي')
    .replace(/كة\s+الش|الش\s+كة|الش\s+ركة/g, 'الشركه');
  let hits = 0;
  for (const hint of HEADER_HINTS) {
    if (key.includes(normalizeArabicSearchKey(hint))) hits += 1;
  }
  return hits >= 2;
}

export function isGenericDocumentTitle(line: string): boolean {
  const strippedBrand = normalizeArabicSearchKey(line)
    .replace(/^[a-z0-9/_-]{2,20}\s+(?=[\u0600-\u06ff])/i, '')
    .replace(/[-–—|]+\s*[a-z0-9\s/_]{1,24}$/i, '')
    .replace(/[:：\-–—]+/g, ' ')
    .trim();
  if (!strippedBrand) return true;
  return GENERIC_TITLE_PATTERNS.some((pattern) => pattern.test(strippedBrand));
}

const LIBYAN_PHONE_GLOBAL_RE = /(?:\+?218[-\s]?|0)(?:9[1-5]|21|61|51|71|23|24|25)[-\s]?\d{3}[-\s]?\d{4}/g;

export function extractLibyanPhonesFromText(text: string): string[] {
  const normalized = normalizeDigitsAndSpaces(text);
  const found = new Set<string>();
  const matches = normalized.match(LIBYAN_PHONE_GLOBAL_RE) ?? [];
  for (const m of matches) {
    const digits = m.replace(/\D/g, '');
    if (digits.startsWith('218') && digits.length === 12) {
      found.add(`+${digits}`);
    } else if (digits.startsWith('0') && digits.length === 10) {
      found.add(`+218${digits.slice(1)}`);
    }
  }
  return [...found];
}

export function hasGarbledOrReversedArabic(text: string): boolean {
  return hasControlOrPuaChars(text) || GARBLED_CHARS_RE.test(text) || REVERSED_ARABIC_TA_MARBUTA_RE.test(text);
}

export function isPlausibleIssueDate(date: Date): boolean {
  if (Number.isNaN(date.getTime())) return false;
  const year = date.getUTCFullYear();
  const maxMs = Date.now() + 30 * 86_400_000;
  return year >= 2005 && year <= new Date().getUTCFullYear() + 1 && date.getTime() <= maxMs;
}

export function parseIssueDateFromText(text: string): Date | null {
  const normalized = normalizeDigitsAndSpaces(text);
  const iso = /\b(20\d{2})[-/_.](\d{1,2})[-/_.](\d{1,2})\b/.exec(normalized);
  if (iso?.[1] && iso[2] && iso[3]) {
    const d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    if (isPlausibleIssueDate(d)) return d;
  }
  const dmy = /\b(\d{1,2})[-/_.](\d{1,2})[-/_.](20\d{2})\b/.exec(normalized);
  if (dmy?.[1] && dmy[2] && dmy[3]) {
    const d = new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])));
    if (isPlausibleIssueDate(d)) return d;
  }
  const searchKey = normalizeArabicSearchKey(normalized);
  for (const [name, month] of Object.entries(ARABIC_MONTHS)) {
    const m = new RegExp(`${name}\\s+(20\\d{2})`).exec(searchKey);
    if (m?.[1]) {
      const d = new Date(Date.UTC(Number(m[1]), month - 1, 1));
      if (isPlausibleIssueDate(d)) return d;
    }
  }
  return null;
}

export function stripSupplierNoise(line: string): string {
  return normalizeDigitsAndSpaces(line)
    .replace(/\u0640+/g, '')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/\b20\d{2}[-/]\d{1,2}[-/]\d{1,2}\b/g, '')
    .replace(/\b\d{1,2}[-/]\d{1,2}[-/]20\d{2}\b/g, '')
    .replace(/\+?218[-\s]?\d[\d\s-]{6,}/g, '')
    .replace(/\b0?9[1-5][-\s]?\d{3}[-\s]?\d{4}\b/g, '')
    .replace(/^(?:[A-Z0-9]{1,4}\s+)(?=(?:شركة|مؤسسة|مكتب|معرض|توكيل|محلات|ابوكتيف|مركز|مجموعة|دار|الشركة)\b)/, '')
    .replace(/^(?:المور[دّ]|الشركة\s*الموردة|اسم\s*الشركة)\s*[:：-]\s*/i, '')
    .replace(/(?:\s+[-–—|]|[-–—|]\s+)\s*(?:فرع|طرابلس|بنغازي|مصرات[ةه]|البيضاء|الزاوي[ةه]|سبها|زليتن|الخمس|السواني|السرّ?اج|هاتف|تليفون|جوال|موبايل|إصدار|اصدار|قائم[ةه]|كشف|نشر[ةه]|فهرس|كتالوج|عرض|اسعار|أسعار|سعر|يناير|فبراير|مارس|ابريل|أبريل|مايو|يونيو|يوليو|اغسطس|أغسطس|سبتمبر|اكتوبر|أكتوبر|نوفمبر|ديسمبر|tel|phone|mob|page|صفح[ةه]|[+\d][\d\s-]*|[A-Za-z0-9/_]{1,12})(?:\s|$).*$/i, '')
    .replace(/\s*[-–—|]\s*$/, '')
    .trim();
}

const PARTS_BRAND_ONLY_RE = /^(?:mobis|mando|hi-?q|oem|kjc|z-?pro|ktf|han-?auto|hanjin|gmb|ctr|btx|gold|dl|ls|hsc|kfm|jrc|mido|tcic|npr|kpr|ypr|nab|atc|beba|hyc|mgz|bnb|carst|dongel|doowoon|doohap|korea|china|japan|germany|taiwan|aisin|denso|bosch|valeo|ngk|gates|dayco|genuine|original|sp\d{3,4}|ne|zr)$/i;

function isLikelyAddressOrNoise(cleaned: string, rawLine: string): boolean {
  if (hasGarbledOrReversedArabic(rawLine) || hasGarbledOrReversedArabic(cleaned)) return true;
  if (SOFTWARE_NOISE_RE.test(cleaned) || PATH_OR_UUID_RE.test(rawLine)) return true;
  if (PARTS_BRAND_ONLY_RE.test(cleaned)) return true;
  if (/^\d[\d\s./-]*$/.test(cleaned)) return true;
  if (!COMPANY_PREFIX_RE.test(cleaned)) {
    const withoutCities = normalizeArabicSearchKey(cleaned)
      .replace(/(?:^|\s)(?:طرابلس|بنغازي|مصراته|البيضاء|الزاويه|سبها|زليتن|الخمس|السواني|شارع|الكنيسه|منطقه|طريق|حي|مقابل|بجانب)(?=\s|$)/g, ' ')
      .trim();
    if (withoutCities.length < 3) return true;
    if (ADDRESS_HINT_RE.test(cleaned)) return true;
    if (PHONE_SEQ_RE.test(rawLine) && withoutCities.length < 5) {
      return true;
    }
    if (/^[A-Za-z0-9_-]{2,8}$/.test(cleaned)) return true;
  }
  return !/[\u0600-\u06ff]{2,}|[A-Za-z]{3,}/.test(cleaned);
}

export function validateSupplierCandidate(rawLine: string): { valid: string | null; rejectedTitle: string | null } {
  const normalized = normalizeDigitsAndSpaces(rawLine);
  if (!normalized || looksLikeTableHeader(normalized)) return { valid: null, rejectedTitle: null };
  if (/^(?:إصدار|اصدار|تاريخ|التاريخ|طبع\s*بتاريخ|ت\.\s*الطباعة|صفحة|page\b)/i.test(normalized)) {
    return { valid: null, rejectedTitle: null };
  }
  const cleaned = stripSupplierNoise(normalized);
  if (cleaned.length < 3) return { valid: null, rejectedTitle: null };
  if (/^(?:رقم|كود|اسم|نوع|سعر|السعر|الشرك[ةه]|الماد[ةه]|البيان|الكمي[ةه])$/.test(cleaned)) {
    return { valid: null, rejectedTitle: null };
  }
  if (isGenericDocumentTitle(cleaned) || isGenericDocumentTitle(normalized)) {
    return { valid: null, rejectedTitle: cleaned };
  }
  if (isLikelyAddressOrNoise(cleaned, normalized)) return { valid: null, rejectedTitle: null };
  return { valid: cleaned, rejectedTitle: null };
}

export function extractDateFromFooters(pages: RawExtractedPage[]): Date | null {
  const lastPage = pages[pages.length - 1];
  const firstPage = pages[0];
  const candidatePool = [
    ...(firstPage?.footerLines ?? []),
    ...(lastPage?.footerLines ?? []),
    ...(firstPage?.lines.slice(-6) ?? []),
    ...(lastPage?.lines.slice(-6) ?? []),
  ];
  for (const line of candidatePool) {
    const parsed = parseIssueDateFromText(line);
    if (parsed) return parsed;
  }
  return null;
}

export function extractFromPdfInfo(pdfInfo: PdfDocumentMetadata | null | undefined): {
  supplier: string | null;
  issuedAt: Date | null;
} {
  if (!pdfInfo) return { supplier: null, issuedAt: null };
  const dateCandidate =
    (pdfInfo.creationDate && isPlausibleIssueDate(pdfInfo.creationDate) ? pdfInfo.creationDate : null) ??
    (pdfInfo.modDate && isPlausibleIssueDate(pdfInfo.modDate) ? pdfInfo.modDate : null);
  let supplier: string | null = null;
  for (const text of [pdfInfo.title, pdfInfo.author]) {
    if (!text) continue;
    const checked = validateSupplierCandidate(text);
    if (checked.valid && /[\u0600-\u06ff]{3,}/.test(checked.valid)) {
      supplier = checked.valid;
      break;
    }
  }
  return { supplier, issuedAt: dateCandidate };
}

export function extractFromFilenameFallback(filename: string | undefined): {
  supplier: string | null;
  issuedAt: Date | null;
} {
  if (!filename) return { supplier: null, issuedAt: null };
  const base = filename.replace(/\.[a-z0-9]{2,5}$/i, '');
  const withoutHashes = base
    .replace(/\u0640+/g, '')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/[_-][0-9a-f]{8}(?:[_-][0-9a-f]{4}){3}[_-][0-9a-f]{12}/gi, '')
    .replace(/[_-][0-9a-f]{8}(?:-[0-9a-f]{4}){0,4}$/i, '')
    .replace(/[_-][0-9a-f]{6,}$/i, '')
    .trim();
  const issuedAt = parseIssueDateFromText(withoutHashes.replace(/_/g, '-'));
  const nameOnly = withoutHashes
    .replace(/_/g, ' ')
    .replace(/\b20\d{2}[-/_. ]\d{1,2}[-/_. ]\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[-/_. ]\d{1,2}[-/_. ]20\d{2}\b/g, ' ')
    .replace(/^(?:قائم[ةه]|كشف|جدول|نشر[ةه]|عرض|ملف|تقرير)\s+(?:ال)?(?:اسعار|أسعار|اصناف|أصناف|مواد|قطع|عام)?\s*(?=[\u0600-\u06ff]{3,})/i, '')
    .replace(/\b(?:MOBIS|Z-PRO|OEM|GT|TODO|VALEO)\b/gi, ' ')
    .replace(/\s+(?:بتاريخ|كشف|اسعار|أسعار|عام|كامل|محدث|نهائي|جديد|شامل|الياباني|الولية)\b/g, ' ')
    .replace(/^(?:كشف|اسعار|أسعار|عام|كامل)\s+/g, '')
    .replace(/\s*[-–—]+\s*\d{1,2}\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s+(?:كامل|محدث|نهائي|جديد|عام|شامل|الياباني|الولية)$/g, '')
    .trim();
  const hasArabic = /[\u0600-\u06ff]{3,}/.test(nameOnly);
  if (!hasArabic) return { supplier: null, issuedAt };
  const checked = validateSupplierCandidate(nameOnly);
  return { supplier: checked.valid, issuedAt };
}
