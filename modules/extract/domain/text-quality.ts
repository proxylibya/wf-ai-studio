import { TEXT_QUALITY_THRESHOLD } from '../../../shared/constants';
import type { TextQualityAssessment } from './types';

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeDigitsAndSpaces(value: string): string {
  const withLatinDigits = value.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
  return withLatinDigits.replace(/\u200f|\u200e|\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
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

function isGarbageChar(code: number): boolean {
  if (code === 0xfffd) return true;
  if (code >= 0xe000 && code <= 0xf8ff) return true;
  if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) return true;
  return !isArabicChar(code) && !isPrintableAscii(code);
}

export function assessPageTextQuality(rawText: string): TextQualityAssessment {
  const compact = rawText.replace(/\s+/g, '');
  const totalChars = compact.length;
  if (totalChars === 0) {
    return { isAcceptable: false, totalChars: 0, validChars: 0, garbageRatio: 1, validRatio: 0 };
  }
  let validChars = 0;
  let garbageChars = 0;
  for (let i = 0; i < compact.length; i += 1) {
    const code = compact.charCodeAt(i);
    if (isArabicChar(code) || isPrintableAscii(code)) validChars += 1;
    else if (isGarbageChar(code)) garbageChars += 1;
  }
  const garbageRatio = garbageChars / totalChars;
  const validRatio = validChars / totalChars;
  const isAcceptable =
    validChars >= TEXT_QUALITY_THRESHOLD.MIN_VALID_CHARS &&
    garbageRatio <= TEXT_QUALITY_THRESHOLD.MAX_GARBAGE_RATIO &&
    validRatio >= TEXT_QUALITY_THRESHOLD.MIN_VALID_RATIO;
  return { isAcceptable, totalChars, validChars, garbageRatio, validRatio };
}
