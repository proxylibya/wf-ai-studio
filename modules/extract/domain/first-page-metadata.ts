import { normalizeDigitsAndSpaces } from './text-quality';
import type { FirstPageMetadata, RawExtractedPage } from './types';

const ARABIC_MONTHS: Record<string, number> = {
  يناير: 1,
  فبراير: 2,
  مارس: 3,
  أبريل: 4,
  ابريل: 4,
  مايو: 5,
  يونيو: 6,
  يوليو: 7,
  أغسطس: 8,
  اغسطس: 8,
  سبتمبر: 9,
  أكتوبر: 10,
  اكتوبر: 10,
  نوفمبر: 11,
  ديسمبر: 12,
};

const HEADER_HINTS = ['رقم الصنف', 'اسم الصنف', 'الرقم الأصلي', 'البيان', 'السعر', 'نقدي', 'item', 'price'];

function looksLikeTableHeader(line: string): boolean {
  const lower = line.toLowerCase();
  let hits = 0;
  for (const hint of HEADER_HINTS) {
    if (lower.includes(hint)) hits += 1;
  }
  return hits >= 2;
}

function parseIssueDateFromText(text: string): Date | null {
  const iso = /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(text);
  if (iso?.[1] && iso[2] && iso[3]) {
    const d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    if (!Number.isNaN(d.getTime())) return d;
  }
  const dmy = /\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/.exec(text);
  if (dmy?.[1] && dmy[2] && dmy[3]) {
    const d = new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])));
    if (!Number.isNaN(d.getTime())) return d;
  }
  for (const [name, month] of Object.entries(ARABIC_MONTHS)) {
    const m = new RegExp(`${name}\\s+(20\\d{2})`).exec(text);
    if (m?.[1]) {
      return new Date(Date.UTC(Number(m[1]), month - 1, 1));
    }
  }
  return null;
}

function stripDateAndSeparators(line: string): string {
  return line
    .replace(/\b20\d{2}[-/]\d{1,2}[-/]\d{1,2}\b/g, '')
    .replace(/\b\d{1,2}[-/]\d{1,2}[-/]20\d{2}\b/g, '')
    .replace(/[-–—|]+.*$/, '')
    .replace(/^(?:المور[دّ]|الشركة الموردة|اسم الشركة|قائمة|كتالوج)\s*[:：-]\s*/i, '')
    .trim();
}

function pickRawSupplierName(lines: string[]): string | null {
  const candidates = lines.slice(0, 8).map(normalizeDigitsAndSpaces).filter((l) => l.length >= 3);
  const explicit = candidates.find((l) => /^(?:المور[دّ]|الشركة الموردة|شركة|مؤسسة)/.test(l));
  if (explicit) {
    const cleaned = stripDateAndSeparators(explicit);
    if (cleaned.length >= 2) return cleaned;
  }
  for (const line of candidates) {
    if (looksLikeTableHeader(line) || /^\d+$/.test(line)) continue;
    const cleaned = stripDateAndSeparators(line);
    if (cleaned.length >= 3 && !/^(?:إصدار|تاريخ|التاريخ)/.test(cleaned)) {
      return cleaned;
    }
  }
  return null;
}

export function extractFirstPageMetadata(pages: RawExtractedPage[]): FirstPageMetadata {
  const firstPage = pages[0];
  if (!firstPage) {
    return { rawSupplierName: null, issuedAt: null, firstPageMetadataIncomplete: true };
  }
  const topLines = [
    ...firstPage.lines.slice(0, 8),
    ...firstPage.rows.slice(0, 3).map((r) => r.join(' ')),
  ]
    .map(normalizeDigitsAndSpaces)
    .filter((l) => l.length > 0);
  const rawSupplierName = pickRawSupplierName(topLines);
  const issuedAt = parseIssueDateFromText(topLines.join('\n'));
  const firstPageMetadataIncomplete = rawSupplierName === null || issuedAt === null;
  return { rawSupplierName, issuedAt, firstPageMetadataIncomplete };
}
