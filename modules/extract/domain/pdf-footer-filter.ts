import { joinCellTokensRtl, type PositionedToken } from './rtl-bidi';
import { normalizeDigitsAndSpaces } from './text-quality';

const BOTTOM_ZONE_MAX_Y_PT = 85;
const REPEAT_PAGE_RATIO = 0.3;

export function normalizeFooterSignature(text: string): string {
  return normalizeDigitsAndSpaces(text)
    .replace(/\b\d+\s*[/\\]\s*\d+\b/g, '#/#')
    .replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g, '#DATE#')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildBottomZoneLineSignatures(tokens: PositionedToken[], pageHeight: number): string[] {
  const cutoffY = Math.min(pageHeight * 0.11, BOTTOM_ZONE_MAX_Y_PT);
  const bottom = tokens.filter((t) => t.y <= cutoffY).sort((a, b) => b.y - a.y || a.x - b.x);
  const bands: PositionedToken[][] = [];
  for (const tok of bottom) {
    const last = bands[bands.length - 1];
    if (last?.[0] && Math.abs(last[0].y - tok.y) <= 4.5) last.push(tok);
    else bands.push([tok]);
  }
  return bands
    .map((band) => normalizeFooterSignature(joinCellTokensRtl(band)))
    .filter((sig) => sig.length >= 6);
}

export function detectRepeatedBottomFooters(
  perPageSignatures: string[][],
  totalPages: number,
): Set<string> {
  const repeated = new Set<string>();
  if (totalPages < 3) return repeated;
  const threshold = Math.max(3, Math.ceil(totalPages * REPEAT_PAGE_RATIO));
  const counts = new Map<string, number>();
  for (const pageSigs of perPageSignatures) {
    for (const sig of new Set(pageSigs)) {
      counts.set(sig, (counts.get(sig) ?? 0) + 1);
    }
  }
  for (const [sig, count] of counts) {
    if (count >= threshold) repeated.add(sig);
  }
  return repeated;
}

const FOOTER_EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const FOOTER_PAGE_FRAC_RE = /^\d{1,4}\s*[/\\]\s*\d{1,4}$/;
const FOOTER_LABEL_RE = /^(?:الهاتف|هاتف|نقال|تليفون|فاكس|إعداد|اعداد|صفحة|رقم\s*الصفحة|تاريخ\s*الطباع[ةه]|طبع\s*بتاريخ)\s*(?:[:/\-]|$)/i;
const MULTI_PHONE_RE = /(?:09[1-5]\d{6,7}|021\d{6,7})[\s\-/|]+(?:09[1-5]\d{6,7}|021\d{6,7})/;
const SINGLE_PHONE_ADDRESS_RE = /(?:^|\s)(?:09[1-5][\s-]?\d{6,7})(?:\s|$|[-/])/;
const ADDRESS_HINT_RE = /(?:بالقرب\s*من|شارع|طرابلس|بنغازي|مصراتة|وزارة|مقابل|بجانب|تقاطع)/;

export function isFooterOrContactLine(rawText: string, cells: string[]): boolean {
  const compact = normalizeDigitsAndSpaces(rawText);
  if (!compact) return true;
  if (FOOTER_EMAIL_RE.test(compact)) return true;
  if (MULTI_PHONE_RE.test(compact)) return true;
  if (FOOTER_LABEL_RE.test(compact) && cells.filter(Boolean).length <= 4) return true;
  if (cells.some((c) => FOOTER_PAGE_FRAC_RE.test(c.trim())) && cells.filter(Boolean).length <= 4) {
    if (SINGLE_PHONE_ADDRESS_RE.test(compact) || /(?:هاتف|الهاتف|طبع|صفحة)/.test(compact)) return true;
  }
  if (SINGLE_PHONE_ADDRESS_RE.test(compact) && ADDRESS_HINT_RE.test(compact)) return true;
  return false;
}
