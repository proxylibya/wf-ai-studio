export interface PriceCandidateInput {
  label: string | null;
  rawValue: string;
}

export interface NormalizedPriceResult {
  pricePrimary: string | null;
  priceSecondaryAmount: string | null;
  priceSecondaryLabel: string | null;
}

const FOREIGN_CURRENCY_RE = /(?:\$|€|£|\busd\b|\beur\b|\bgbp\b|\bsar\b|\begp\b|\btnd\b|دولار|يورو|ريال|جنيه|درهم)/i;
const VALID_NUM_RE = /(\d+(?:[.,]\d+)?)/;

interface ParsedCandidate {
  amount: string;
  label: string | null;
}

export function parseLibyanPriceAmount(rawValue: string): string | null {
  const cleaned = rawValue.replace(/\s+/g, ' ').trim();
  if (!cleaned || FOREIGN_CURRENCY_RE.test(cleaned)) return null;
  const withoutCurrency = cleaned.replace(/(?:د\.?\s*ل|دينار|\blyd\b)/gi, '').trim();
  const normalizedNum = withoutCurrency.replace(/,(?=\d{3}\b)/g, '');
  const match = VALID_NUM_RE.exec(normalizedNum);
  if (!match?.[1]) return null;
  const numeric = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 999_999_999) return null;
  return numeric.toFixed(3);
}

function pickPrimaryIndex(items: ParsedCandidate[]): number {
  const cashIdx = items.findIndex((i) => i.label !== null && /(?:نقدي|cash)/i.test(i.label));
  if (cashIdx >= 0) return cashIdx;
  const pieceIdx = items.findIndex((i) => i.label !== null && /(?:قطعة|قطعه|مفرق)/.test(i.label));
  if (pieceIdx >= 0) return pieceIdx;
  return 0;
}

function cleanSecondaryLabel(label: string | null): string {
  const trimmed = label?.replace(/^(?:سعر|السعر)\s+/, '').trim() ?? '';
  return trimmed.length > 0 ? trimmed : 'السعر الثاني';
}

export function normalizePrice(candidates: PriceCandidateInput[]): NormalizedPriceResult {
  const parsed: ParsedCandidate[] = [];
  for (const c of candidates) {
    const amount = parseLibyanPriceAmount(c.rawValue);
    if (!amount) continue;
    const label = c.label ? c.label.trim() : null;
    parsed.push({ amount, label });
  }
  if (parsed.length === 0) {
    return { pricePrimary: null, priceSecondaryAmount: null, priceSecondaryLabel: null };
  }
  if (parsed.length === 1) {
    return {
      pricePrimary: parsed[0]?.amount ?? null,
      priceSecondaryAmount: null,
      priceSecondaryLabel: null,
    };
  }
  const primaryIdx = pickPrimaryIndex(parsed);
  const primary = parsed[primaryIdx];
  const secondary = parsed.find((_, idx) => idx !== primaryIdx);
  return {
    pricePrimary: primary?.amount ?? null,
    priceSecondaryAmount: secondary?.amount ?? null,
    priceSecondaryLabel: secondary ? cleanSecondaryLabel(secondary.label) : null,
  };
}
