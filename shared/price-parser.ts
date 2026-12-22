const FOREIGN_CURRENCY_RE = /(?:\$|€|£|\busd\b|\beur\b|\bgbp\b|\bsar\b|\begp\b|\btnd\b|دولار|يورو|ريال|جنيه|درهم)/i;
const PART_CODE_LIKE_RE = /[A-Za-z0-9]-[A-Za-z0-9]|\d[A-Za-z]|[A-Za-z]\d/;
const PURE_PRICE_RE = /^(\d+(?:[.,]\d{1,3})?)$/;

export interface ParsedLibyanPrice {
  amount: number | null;
  foreign: boolean;
}

/**
 * Single enforcement point for parsing positive Libyan Dinar prices.
 * Rejects foreign currencies, part/OEM-like tokens, non-numeric noise, and zero/negative values.
 */
export function parsePositiveLibyanPrice(rawValue: string): ParsedLibyanPrice {
  const cleaned = rawValue.replace(/\s+/g, ' ').trim();
  if (!cleaned) return { amount: null, foreign: false };
  if (FOREIGN_CURRENCY_RE.test(cleaned)) return { amount: null, foreign: true };
  const withoutCurrency = cleaned
    .replace(/(?:د\.?\s*ل|دينار|\blyd\b)/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!withoutCurrency || PART_CODE_LIKE_RE.test(withoutCurrency)) {
    return { amount: null, foreign: false };
  }
  const normalizedNum = withoutCurrency.replace(/,(?=\d{3}(?:[.,]|$))/g, '');
  const match = PURE_PRICE_RE.exec(normalizedNum);
  if (!match?.[1]) return { amount: null, foreign: false };
  const numeric = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 999_999_999) {
    return { amount: null, foreign: false };
  }
  return { amount: numeric, foreign: false };
}
