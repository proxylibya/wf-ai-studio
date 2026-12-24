import { normalizeDigitsAndSpaces } from './text-quality';

export interface PositionedToken {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize?: number;
}

const ARABIC_CHAR_RE = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/;
const TIGHT_GLYPH_GAP_PT = 1.6;

function getTightGap(prev: PositionedToken, cur: PositionedToken): number {
  const base = Math.min(prev.fontSize ?? 0, cur.fontSize ?? 0);
  return base > 0 ? Math.max(TIGHT_GLYPH_GAP_PT, base * 0.22) : TIGHT_GLYPH_GAP_PT;
}

export function hasArabicText(text: string): boolean {
  return ARABIC_CHAR_RE.test(text);
}

export function isLikelyRtlRow(tokens: PositionedToken[]): boolean {
  let arabicCount = 0;
  let latinOnlyCount = 0;
  for (const t of tokens) {
    const clean = t.str.trim();
    if (!clean) continue;
    if (hasArabicText(clean)) arabicCount += 1;
    else if (/[A-Za-z]/.test(clean)) latinOnlyCount += 1;
  }
  return arabicCount > 0 && arabicCount >= latinOnlyCount * 0.35;
}

function estimateWidth(token: PositionedToken): number {
  const charWidth = token.fontSize ? Math.max(2.2, token.fontSize * 0.42) : 3.5;
  return Math.max(token.width, token.str.length * charWidth);
}

function stripQuotes(s: string): string {
  return s.trim().replace(/^['"«»]+|['"«»]+$/g, '').trim();
}

function fixReversedHyphenOem(ltr: PositionedToken[], joined: string): string {
  if (ltr.length === 2) {
    const left = stripQuotes(ltr[0]?.str ?? '');
    const right = stripQuotes(ltr[1]?.str ?? '');
    if (/^[A-Z0-9]{4,6}$/i.test(left) && /^[-.]\d{5}$/.test(right)) {
      const sep = right[0] ?? '-';
      return `${right.slice(1)}${sep}${left}`;
    }
    if (/^\d{5}[-.]$/.test(left) && /^[A-Z0-9]{4,6}$/i.test(right)) {
      return `${left}${right}`;
    }
  }
  return stripQuotes(joined).replace(
    /\b([A-Z0-9]{4,6})([-.])(\d{5})\b/gi,
    (_m, a: string, sep: string, b: string) =>
      /[A-Z]/i.test(a) && !/^\d{5}$/.test(a) ? `${b}${sep}${a}` : `${a}${sep}${b}`,
  );
}

function joinLtrRun(tokens: PositionedToken[]): string {
  const ltr = [...tokens].sort((a, b) => a.x - b.x);
  let out = ltr[0]?.str ?? '';
  for (let i = 1; i < ltr.length; i += 1) {
    const prev = ltr[i - 1];
    const cur = ltr[i];
    if (!prev || !cur) continue;
    const gap = cur.x - (prev.x + estimateWidth(prev));
    const tight = gap <= getTightGap(prev, cur) && prev.width > 0;
    const hyphenAdj = /[-.]$/.test(prev.str.trim()) || /^[-.]/.test(cur.str.trim());
    out += tight || hyphenAdj ? cur.str : ` ${cur.str}`;
  }
  return fixReversedHyphenOem(ltr, out);
}

function shouldGlueRtlPair(rightTok: PositionedToken, leftTok: PositionedToken): boolean {
  if (rightTok.width <= 0 && leftTok.width <= 0) return false;
  const leftEnd = leftTok.x + estimateWidth(leftTok);
  const gap = rightTok.x - leftEnd;
  return gap <= getTightGap(leftTok, rightTok) && (rightTok.str.length <= 4 || leftTok.str.length <= 4);
}

function mergeAdjacentLtrRuns(rtlSortedTokens: PositionedToken[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < rtlSortedTokens.length) {
    const current = rtlSortedTokens[i];
    if (!current) { i += 1; continue; }
    if (hasArabicText(current.str)) {
      const prev = i > 0 ? rtlSortedTokens[i - 1] : undefined;
      if (prev && hasArabicText(prev.str) && parts.length > 0 && shouldGlueRtlPair(prev, current)) {
        parts[parts.length - 1] = `${parts[parts.length - 1]}${current.str}`;
      } else {
        parts.push(current.str);
      }
      i += 1;
      continue;
    }
    const ltrRun: PositionedToken[] = [current];
    let j = i + 1;
    while (j < rtlSortedTokens.length) {
      const next = rtlSortedTokens[j];
      if (!next || hasArabicText(next.str)) break;
      ltrRun.push(next);
      j += 1;
    }
    parts.push(ltrRun.length > 1 ? joinLtrRun(ltrRun) : current.str);
    i = j;
  }
  return parts.join(' ');
}

export function joinCellTokensRtl(tokens: PositionedToken[], forceRtl?: boolean): string {
  const cleanTokens = tokens
    .map((t) => ({ ...t, str: normalizeDigitsAndSpaces(t.str) }))
    .filter((t) => t.str.length > 0);
  if (cleanTokens.length === 0) return '';
  if (cleanTokens.length === 1) return cleanTokens[0]?.str ?? '';

  const useRtl = forceRtl ?? cleanTokens.some((t) => hasArabicText(t.str));
  if (!useRtl) {
    return normalizeDigitsAndSpaces(joinLtrRun(cleanTokens));
  }
  const rtl = [...cleanTokens].sort((a, b) => {
    const rightDiff = (b.x + Math.max(0, b.width)) - (a.x + Math.max(0, a.width));
    return rightDiff !== 0 ? rightDiff : b.x - a.x;
  });
  return normalizeDigitsAndSpaces(mergeAdjacentLtrRuns(rtl));
}

export function joinWrappedCellLines(lines: string[]): string {
  if (lines.length === 0) return '';
  let acc = normalizeDigitsAndSpaces(lines[0] ?? '');
  for (let i = 1; i < lines.length; i += 1) {
    const next = normalizeDigitsAndSpaces(lines[i] ?? '');
    if (!next) continue;
    if (!acc) { acc = next; continue; }
    const endsWithJoiner = /[-/]$/.test(acc);
    const shortFragment = !next.includes(' ') && next.length <= 4;
    const isBrokenLatin = /[A-Za-z]$/.test(acc) && /^[A-Za-z0-9]{1,3}$/.test(next);
    const isBrokenArabicWord = /[\u0600-\u06ff]$/.test(acc) && /^[\u0600-\u06ff]{1,3}$/.test(next);
    acc += endsWithJoiner || (shortFragment && (isBrokenLatin || isBrokenArabicWord || /^\d{1,2}$/.test(next))) ? next : ` ${next}`;
  }
  return normalizeDigitsAndSpaces(acc);
}

export function sortLinesInBand(tokens: PositionedToken[]): string {
  const useRtl = isLikelyRtlRow(tokens);
  return joinCellTokensRtl(tokens, useRtl);
}
