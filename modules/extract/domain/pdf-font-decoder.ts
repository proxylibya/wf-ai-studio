/**
 * Deterministic decoder for Microsoft: Print To PDF broken Arabic font tables
 * observed in Libyan ERP catalogs (7 of 20 golden PDF samples).
 */

const HEADER_PHRASE_RULES: Array<[RegExp, string]> = [
  [/سع\u0299\s*ال\u097B\u02AEع/g, 'سعر البيع'],
  [/ال\u0299ق\u02A4\s*ا[ﻻلا]صلي/g, 'الرقم الاصلي'],
  [/ال\u02B5[ـ\s]*\u0299\u0615ة/g, 'الشركة'],
  [/اس[ـ\s]*\u02A4\s*ال\u02B9\u02B6ف/g, 'اسم الصنف'],
  [/رق\u02A4\s*ال\u02B9\u02B6ف/g, 'رقم الصنف'],
  [/رق\u02A6\s*ال\u02B8ف\u02B4ة/g, 'رقم الصفحة'],
  [/\u097C\u02A1ع\s*ب\u02B1ار\u0204خ/g, 'طبع بتاريخ'],
  [/ن\u0299ج\u02A6\s*أن\s*ت\s*\u02A6\u0612ن\s*أسعارنا\s*ق\u0297\s*نال\u0295\s*رضاك\u02A4/g, 'نرجو أن تكون أسعارنا قد نالت رضاكم'],
];

const BODY_GLYPH_MAP: Record<string, string> = {
  '\u01FC': 'ب', '\u01FD': 'ي', '\u0203': 'ب', '\u0204': 'ي',
  '\u020B': 'ط', '\u020C': 'ط', '\u020E': 'ص', '\u020F': 'ء',
  '\u0210': 'ث', '\u0211': 'ي', '\u0218': 'ق', '\u021E': 'ك',
  '\u027A': 'ع', '\u027E': 'ف', '\u027F': 'ف', '\u0280': 'ق',
  '\u0281': 'ق', '\u0285': 'ف', '\u0295': 'ت', '\u0296': 'ب',
  '\u0297': 'ت', '\u0298': 'ث', '\u0299': 'د', '\u029B': 'ر',
  '\u029C': 'ز', '\u029D': 'س', '\u029E': 'ذ', '\u02A0': 'ظ',
  '\u02A1': 'ط', '\u02A2': 'ط', '\u02A3': 'ص', '\u02A4': 'م',
  '\u02A5': 'ك', '\u02A6': 'م', '\u02A7': 'ن', '\u02A8': 'و',
  '\u02AE': 'ي', '\u02B0': 'ب', '\u02B1': 'ت', '\u02B2': 'ث',
  '\u02B3': 'ج', '\u02B4': 'ح', '\u02B5': 'ش', '\u02B6': 'س',
  '\u02B7': 'ش', '\u02B8': 'ص', '\u02B9': 'ص', '\u02BA': 'م',
  '\u02BB': 'ن', '\u02BD': 'ي', '\u0612': 'و', '\u0614': 'ب',
  '\u0615': 'ك', '\u0617': 'ك', '\u097B': 'ب', '\u097C': 'ب',
  '\u097D': 'ي',
};

const PUA_ARABIC_MAP: Record<string, string> = {
  '\uF220': ' ', '\uF241': 'ا', '\uF266': 'د', '\uF269': 'ر',
  '\uF26A': 'ر', '\uF271': 'ش', '\uF286': 'لج', '\uF2B7': 'ك',
  '\uF2CD': 'ي', '\uF2D2': 'ة',
};

const LTR_WORD_FIXES: Array<[RegExp, string]> = [
  [/ينسسج/g, 'جينسس'],
  [/سنتاك/g, 'اكسنت'],
  [/ستقيمم/g, 'مستقيم'],
  [/يسكود/g, 'ديسكو'],
  [/ينتوروس/g, 'سورينتو'],
  [/توانيكب/g, 'بيكانتو'],
  [/طوربوص/g, 'سبورتو'],
  [/هيفاتنس/g, 'سنتافيه'],
  [/هفيانتس/g, 'سنتافيه'],
  [/ستنافيه/g, 'سنتافيه'],
  [/ستنافي/g, 'سنتافي'],
  [/يركروز/g, 'فيراكروز'],
  [/صبورطو/g, 'سبورتو'],
  [/صبورتو/g, 'سبورتو'],
  [/مبومب/g, 'بمب'],
  [/يور(?=\s|$|\+|\/)/g, 'ريو'],
  [/(^|[\s(+/])ازير(?=\s|$|\+)/g, '$1ازيرا'],
  [/ﻻنتر/g, 'النترا'],
  [/(^|[\s(+/])لانتر(?=\s|$|\+)/g, '$1النترا'],
  [/مفيك/g, 'مكيف'],
  [/الرصمب/g, 'المصب'],
  [/موبج/g, 'موبس'],
  [/اتشبولة حر\s*ة\s*ار/g, 'اتشبولة حرارة'],
  [/اتشيبولة/g, 'اتشبولة'],
  [/اسكاطلة/g, 'اسكاتلة'],
];

const GARBLED_SIG_RE = /[\u01FC-\u021E\u027A-\u02BD\u0612-\u0617\u097B-\u097D]/;
const PUA_SIG_RE = /[\uF220-\uF2FF]/;
const ARABIC_CHAR_RE = /[\u0621-\u064A]/;

export function hasGarbledPrintPdfEncoding(text: string): boolean {
  return GARBLED_SIG_RE.test(text) || PUA_SIG_RE.test(text);
}

const GARBLED_OR_PUA_GLOBAL_RE = /[\u01FC-\u021E\u027A-\u02BD\u0612-\u0617\u097B-\u097D\uF220-\uF2FF]/g;

export function getGarbledOrPuaRatio(text: string): number {
  const nonWs = text.replace(/\s+/g, '');
  if (!nonWs.length) return 0;
  const matches = nonWs.match(GARBLED_OR_PUA_GLOBAL_RE);
  return matches ? matches.length / nonWs.length : 0;
}

function decodePuaText(input: string): string {
  if (!PUA_SIG_RE.test(input)) return input;
  return input.replace(/[\uF220-\uF2FF]+/g, (segment) => {
    const mapped = [...segment].map((ch) => PUA_ARABIC_MAP[ch] ?? ch);
    return mapped.reverse().join('');
  });
}

function decodeBodyToken(token: string): string {
  if (!GARBLED_SIG_RE.test(token)) return token;
  const first = token[0] ?? '';
  const last = token[token.length - 1] ?? '';
  const garbledCount = [...token].filter((ch) => ch in BODY_GLYPH_MAP).length;
  const arabicCount = [...token].filter((ch) => ARABIC_CHAR_RE.test(ch)).length;
  const fullLtrFlipped =
    first in BODY_GLYPH_MAP &&
    ARABIC_CHAR_RE.test(last) &&
    garbledCount >= arabicCount &&
    !/[ةاويهنر]$/.test(token) &&
    !/ار$|وز$|ني$|اك$|نفال$/.test(token);
  if (fullLtrFlipped) {
    return [...token].reverse().map((ch) => BODY_GLYPH_MAP[ch] ?? ch).join('');
  }
  let res = '';
  let i = 0;
  while (i < token.length) {
    const ch = token[i] ?? '';
    if (ch in BODY_GLYPH_MAP) {
      let j = i;
      while (j < token.length && ((token[j] ?? '') in BODY_GLYPH_MAP)) j += 1;
      for (let k = j - 1; k >= i; k -= 1) {
        const g = token[k] ?? '';
        res += BODY_GLYPH_MAP[g] ?? g;
      }
      i = j;
    } else {
      res += ch;
      i += 1;
    }
  }
  return res;
}

export function decodePrintPdfText(input: string): string {
  if (!input || !hasGarbledPrintPdfEncoding(input)) return input;
  let out = decodePuaText(input);
  for (const [pattern, replacement] of HEADER_PHRASE_RULES) {
    out = out.replace(pattern, replacement);
  }
  if (GARBLED_SIG_RE.test(out)) {
    out = out.split(/(\s+|[-+/\\()])/).map((part) => (GARBLED_SIG_RE.test(part) ? decodeBodyToken(part) : part)).join('');
  }
  for (const [pattern, replacement] of LTR_WORD_FIXES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
