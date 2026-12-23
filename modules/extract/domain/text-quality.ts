import { fixArabicOrthography, normalizeArabicKey } from '../../../shared/arabic-orthography';
import { TEXT_QUALITY_THRESHOLD } from '../../../shared/constants';
import type { TextQualityAssessment } from './types';

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

const PRESENTATION_LIGATURE_MAP: Record<string, string> = {
  '\ufef5': 'لآ', '\ufef6': 'لآ', '\ufef7': 'لأ', '\ufef8': 'لأ',
  '\ufef9': 'لإ', '\ufefa': 'لإ', '\ufefb': 'لا', '\ufefc': 'لا',
};

const CONTROL_CHAR_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g;
const CONTROL_OR_PUA_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ue000-\uf8ff\ufffd]/;

export function hasControlOrPuaChars(value: string): boolean {
  return CONTROL_OR_PUA_RE.test(value);
}

export function normalizeArabicUnicode(value: string): string {
  const mappedLigatures = value.replace(/[\ufef5-\ufefc]/g, (ch) => PRESENTATION_LIGATURE_MAP[ch] ?? ch);
  const compat = mappedLigatures.normalize('NFKC');
  return compat
    .replace(CONTROL_CHAR_RE, '')
    .replace(/\u0640/g, '')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/\u00a0/g, ' ');
}

export function normalizeDigitsAndSpaces(value: string): string {
  const unicodeClean = normalizeArabicUnicode(value);
  const withLatinDigits = unicodeClean.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
  return fixArabicOrthography(withLatinDigits).replace(/[ \t]+/g, ' ').trim();
}

export function normalizeArabicSearchKey(value: string): string {
  return normalizeArabicKey(normalizeDigitsAndSpaces(value));
}

function isArabicChar(code: number): boolean {
  return (
    (code >= 0x0600 && code <= 0x06ff) ||
    (code >= 0x0750 && code <= 0x077f) ||
    (code >= 0x08a0 && code <= 0x08ff) ||
    (code >= 0xfb50 && code <= 0xfdff) ||
    (code >= 0xfe70 && code <= 0xfeff)
  );
}

function isPrintableAscii(code: number): boolean {
  return code >= 0x21 && code <= 0x7e;
}

function isGarbledNonAsciiChar(code: number): boolean {
  if (code === 0xfffd) return true;
  if (code >= 0xe000 && code <= 0xf8ff) return true;
  if (code >= 0x0180 && code <= 0x02ff) return true;
  return code >= 0x0900 && code <= 0x097f;
}

function isGarbageChar(code: number): boolean {
  if (code === 0xfffd) return true;
  if (code >= 0xe000 && code <= 0xf8ff) return true;
  if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) return true;
  return !isArabicChar(code) && !isPrintableAscii(code);
}

export function assessPageTextQuality(rawText: string): TextQualityAssessment {
  const normalized = normalizeArabicUnicode(rawText);
  const compact = normalized.replace(/\s+/g, '');
  const totalChars = compact.length;
  if (totalChars === 0) {
    return { isAcceptable: false, totalChars: 0, validChars: 0, garbageRatio: 1, validRatio: 0, garbledNonAsciiRatio: 1 };
  }
  let validChars = 0;
  let garbageChars = 0;
  let nonAsciiChars = 0;
  let garbledNonAsciiChars = 0;
  for (let i = 0; i < compact.length; i += 1) {
    const code = compact.charCodeAt(i);
    if (isArabicChar(code) || isPrintableAscii(code)) validChars += 1;
    else if (isGarbageChar(code)) garbageChars += 1;
    if (code > 0x7e) {
      nonAsciiChars += 1;
      if (isGarbledNonAsciiChar(code)) garbledNonAsciiChars += 1;
    }
  }
  const garbageRatio = garbageChars / totalChars;
  const validRatio = validChars / totalChars;
  const garbledNonAsciiRatio = nonAsciiChars > 0 ? garbledNonAsciiChars / nonAsciiChars : 0;
  const hasBrokenNonAsciiFont =
    nonAsciiChars >= TEXT_QUALITY_THRESHOLD.MIN_VALID_CHARS &&
    garbledNonAsciiRatio > TEXT_QUALITY_THRESHOLD.MAX_GARBLED_NON_ASCII_RATIO;
  const isAcceptable =
    validChars >= TEXT_QUALITY_THRESHOLD.MIN_VALID_CHARS &&
    garbageRatio <= TEXT_QUALITY_THRESHOLD.MAX_GARBAGE_RATIO &&
    validRatio >= TEXT_QUALITY_THRESHOLD.MIN_VALID_RATIO &&
    !hasBrokenNonAsciiFont;
  return { isAcceptable, totalChars, validChars, garbageRatio, validRatio, garbledNonAsciiRatio };
}

export function hasGarbledHeaderLines(rawLines: string[]): boolean {
  const topLines = rawLines.slice(0, 8);
  let garbledChars = 0;
  let totalNonSpace = 0;
  for (const line of topLines) {
    if (CONTROL_OR_PUA_RE.test(line)) return true;
    for (let i = 0; i < line.length; i += 1) {
      const code = line.charCodeAt(i);
      if (code <= 0x20) continue;
      totalNonSpace += 1;
      if (isGarbledNonAsciiChar(code)) garbledChars += 1;
    }
  }
  return totalNonSpace > 0 && garbledChars / totalNonSpace >= 0.08;
}
