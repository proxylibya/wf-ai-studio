import { normalizeDigitsAndSpaces } from './text-quality';

export interface OemExtractionResult {
  originalNumber: string;
  secondaryCodes: string[];
  remainingText: string;
}

const EXCLUDED_TOKENS = new Set([
  'GDI', 'CRDI', 'ABS', 'STD', 'USA', 'OLD', 'NEW', 'OEM', 'MOBIS', 'GOLD',
  'HAN', 'HAN-AUTO', 'HANJIN', 'HI-Q', 'KJC', 'GMB', 'CTR', 'DL', 'IT', 'HK',
  'BTX', 'MIDO', 'TCIC', 'HSC', 'KFM', 'JRC', 'PK', 'NGK', 'DYF', 'NPR', 'KPR',
  'BNB', 'HYC', 'MGZ', 'BEBA', 'YPR', 'NAB', 'ATC', 'CARST', 'DOOWOON', 'DONGEL',
  'DONG', 'YANG', 'NAM', 'DOOHAP', 'RHEEJIN', 'HANON', 'GM', 'AA', 'SL', 'HS',
  'LH', 'RH', '4WD', '2WD', 'AWD', '4X4', 'V6', 'V8', 'V4', 'V12',
  'SM3', 'SM5', 'SM6', 'SM7', 'I10', 'I20', 'I30', 'I40', 'XG30', 'XG',
  'H1', 'HD45', 'HD65', 'HD72', 'HD75', 'EF', 'FD', 'FJ', 'GT', 'GL', 'GLS',
  'LX', 'EX', 'SX', 'DX', 'SE', 'LE', 'SR', 'XLE', 'G70', 'G80', 'G90', 'K7',
  '1UZ', '2UZ', '1FZ', '1TR', '2TR', '1GR', '3RZ', '2KD', '1KD', '2L', '3L',
  '1ZZ', '1ZR', '2ZR', '2VZ', '5VZ',
  '4G63', '4G64', '4G13', '4G15', '4G15T', '4G18', '4G32', 'G4GC', 'G4FC', 'D4CB', 'D4BH', '4A202', '4B11', 'L200',
  'AT', 'MT', 'AC', 'DC', 'CVT', 'TURBO',
  'GAS', 'DSL', 'NO', 'MM', 'CM', 'KG', 'ML', 'OH', 'OK', 'UP', 'IN', 'TO', 'LEFT', 'RIGHT', 'DOWN', 'CHINA', 'ALSAFEER', 'AUTO', 'PLUS', 'TAIWAN', 'KOREA', 'JAPAN', 'GERMANY', 'WHITE', 'BLACK', 'RED', 'BLUE', 'GREEN', 'YELLOW',
]);

const YEAR_RE = /^(?:19[89]\d|20[0-3]\d)$/;
const DECIMAL_SPEC_RE = /^\d{1,3}\.\d{1,3}$/;
const DIMENSION_RE = /^(?:[A-Z]{0,2}\d+(?:\.\d+)?[*x×]\d+(?:\.\d+)?(?:[*x×-]{1,2}\d+(?:\.\d+)?)?)$/i;
const HYUNDAI_X_SUFFIX_RE = /^\dX\d{3}$/i;
const SLASH_DIMENSION_RE = /^\d{2,4}\/\d+(?:\.\d+)?$/;
const RANGE_YEAR_RE = /^(?:19|20)\d{2}[-/](?:19|20)?\d{2}$/;
const SHORT_YEAR_RANGE_RE = /^(?:[0-3]\d|8\d|9\d)[-/](?:[0-3]\d|8\d|9\d)$/;
const MODEL_YEAR_RE = /^(?:SM\d|I[1-4]0|H1|HD\d{2})[-/.](?:19|20)?\d{2,4}(?:[-/]\d{2})?$/i;
const ENGINE_CODE_RE = /^(?:4G\d{2}[A-Z]?|G4[A-Z]{2}|D4[A-Z]{2}|4B1[0-2]|4A202)$/i;

const HYPHEN_OEM_RE = /^(?:[A-Z0-9]{1,6}-){1,3}[A-Z0-9]{2,10}$/i;
const BELT_OEM_RE = /^[2-9]PK\d{3,4}$/i;
const ALPHA_NUM_OEM_RE = /^(?=[A-Z0-9]{4,14}$)(?=.*\d)(?=.*[A-Z])[A-Z0-9]+$/i;
const LONG_NUM_OEM_RE = /^\d{6,12}$/;
const SHORT_NUM_OEM_RE = /^\d{5}$/;
const FOUR_DIGIT_OEM_RE = /^\d{4}$/;
const DOT_OEM_RE = /^[A-Z0-9]{2,6}\.[A-Z0-9]{4,6}(?:\.[A-Z0-9]{1,3})?$/i;
const SHORT_CODE_RE = /^(?:[A-Z0-9]{2,4}[A-Z]|[A-Z]\d[A-Z]?)$/i;

function stripPunctuation(raw: string): string {
  return raw.replace(/^[,;:()[\]{}"'«»/\\+\u0640]+|[,;:()[\]{}"'«»/\\+\u0640]+$/g, '');
}

function isDisqualifiedToken(token: string): boolean {
  const upper = token.toUpperCase();
  if (token.length < 3 || token.length > 20) return true;
  if (EXCLUDED_TOKENS.has(upper) || ENGINE_CODE_RE.test(upper)) return true;
  if (YEAR_RE.test(token) || RANGE_YEAR_RE.test(token) || SHORT_YEAR_RANGE_RE.test(token)) return true;
  if (MODEL_YEAR_RE.test(upper)) return true;
  if (DECIMAL_SPEC_RE.test(token)) return true;
  if (DIMENSION_RE.test(token) && !HYUNDAI_X_SUFFIX_RE.test(token)) return true;
  if (SLASH_DIMENSION_RE.test(token)) return true;
  if (/^[\u0600-\u06ff]+$/.test(token)) return true;
  if (/^\d{1,4}$/.test(token)) return true;
  if (/^(?:SM\d|I[1-4]0|HD\d{2}|G[789]0|XG\d{2})$/i.test(upper)) return true;
  return false;
}

function scoreOemCandidate(token: string, nextToken: string, prevToken: string): number {
  const clean = stripPunctuation(token);
  if (isDisqualifiedToken(clean)) return 0;
  const upper = clean.toUpperCase();
  if (HYPHEN_OEM_RE.test(upper) && /\d/.test(upper)) return 100;
  if (BELT_OEM_RE.test(upper)) return 98;
  if (DOT_OEM_RE.test(upper)) return 96;
  if (LONG_NUM_OEM_RE.test(upper)) return 92;
  if (ALPHA_NUM_OEM_RE.test(upper)) {
    if (/(?:^SP\d{3,4}$|^GOLD\d{3,4}$|^HI-?Q\d{3,4}$|^PNP\d{3,4}$|^FBY\d{3,4}$)/i.test(upper)) {
      return 94;
    }
    if (/^[A-Z0-9]{5,12}$/i.test(upper)) return 90;
    return 75;
  }
  if (SHORT_NUM_OEM_RE.test(upper)) {
    if (/^(?:سن|ضربات|قطعة|قطع|مل|لتر)/.test(nextToken)) return 0;
    if (/^(?:محرك|موديل|مقاس|م)$/.test(prevToken)) return 0;
    return 78;
  }
  if (SHORT_CODE_RE.test(upper) && /\d/.test(upper) && clean.length >= 4) return 60;
  return 0;
}

function splitCompoundOem(raw: string): string[] {
  const cleaned = stripPunctuation(raw);
  if (RANGE_YEAR_RE.test(cleaned) || SHORT_YEAR_RANGE_RE.test(cleaned) || SLASH_DIMENSION_RE.test(cleaned)) {
    return [cleaned];
  }
  const sep = raw.includes('+') ? '+' : (raw.includes('/') ? '/' : null);
  if (!sep) return [cleaned];
  const parts = raw.split(sep).map(stripPunctuation).filter(Boolean);
  return parts.length > 1 ? parts : [cleaned];
}

function collectMatches(words: string[]): Array<{ index: number; code: string; score: number }> {
  const matches: Array<{ index: number; code: string; score: number }> = [];
  for (let i = 0; i < words.length; i += 1) {
    const rawWord = words[i] ?? '';
    const prev = words[i - 1] ?? '';
    const next = words[i + 1] ?? '';
    const subParts = splitCompoundOem(rawWord);
    let bestScore = 0;
    const validParts: string[] = [];
    for (const part of subParts) {
      const score = scoreOemCandidate(part, next, prev);
      if (score >= 70) {
        validParts.push(part.toUpperCase());
        bestScore = Math.max(bestScore, score);
      }
    }
    if (validParts.length > 0 && bestScore >= 70) {
      const sep = rawWord.includes('/') && !rawWord.includes('+') ? '/' : '+';
      matches.push({ index: i, code: validParts.join(sep), score: bestScore });
    }
  }
  return matches;
}

export function extractOemFromText(rawText: string): OemExtractionResult {
  const cleaned = normalizeDigitsAndSpaces(rawText).replace(/([A-Za-z0-9])\s*-\s*([A-Za-z0-9])/g, '$1-$2');
  if (!cleaned) return { originalNumber: '', secondaryCodes: [], remainingText: '' };
  const words = cleaned.split(/\s+/);
  const matches = collectMatches(words);
  if (matches.length === 0) {
    return { originalNumber: '', secondaryCodes: [], remainingText: cleaned };
  }
  const ranked = [...matches].sort((a, b) => b.score - a.score || b.code.length - a.code.length);
  const primary = ranked[0];
  if (!primary) return { originalNumber: '', secondaryCodes: [], remainingText: cleaned };
  const consumedIndices = new Set<number>([primary.index]);
  const secondaryCodes: string[] = [];
  for (const m of ranked.slice(1)) {
    if (m.score >= 88 && m.code !== primary.code && !secondaryCodes.includes(m.code)) {
      secondaryCodes.push(m.code);
      consumedIndices.add(m.index);
    }
  }
  const remaining = words.filter((_, idx) => !consumedIndices.has(idx)).join(' ');
  return {
    originalNumber: primary.code,
    secondaryCodes,
    remainingText: normalizeDigitsAndSpaces(remaining),
  };
}

const INVALID_OEM_SPEC_RE = /^(?:(?:6|12|24|36|48)V(?:\d{1,4}W?(?:\/\d{1,4}W?)?)?|\d{1,4}W(?:\/\d{1,4}W?)?(?:\d{1,2}V)?|\d{2,4}\/\d{2,4}W|STD|FR=RR|UNIV(?:I|E)RSAL|PORTER|KIA|HYUNDAI|DAEWOO|TOYOTA|NISSAN|MOBIS|GOLD|CTR|GMB|KJC|BTX|HI-?Q|HAN-?AUTO|HANJIN|LEFT|RIGHT|DOWN|UP|L\+R|LH\+RH|L\/R|R\/L|L\.H|R\.H|DONGIL|ALSAFEER|CHINA|TAIWAN|KOREA)$/i;
const PUNCT_ONLY_RE = /^[\s+_.,:;/\\\-*()[\]{}"'«»]+$/;
const ARABIC_WORD_RE = /[\u0600-\u06ff]/;

export function isDimensionSpec(raw: string): boolean {
  const clean = normalizeDigitsAndSpaces(raw).trim();
  if (DOT_OEM_RE.test(clean)) return false;
  return DIMENSION_RE.test(clean) && !HYUNDAI_X_SUFFIX_RE.test(clean);
}

export function isValidExplicitOem(raw: string, options: { allowFourDigit?: boolean } = {}): boolean {
  const clean = normalizeDigitsAndSpaces(raw).trim().replace(/^['"«»]+|['"«»]+$/g, '').trim();
  if (!clean || clean.length < 3 || clean.length > 28) return false;
  if (clean === '0000') return false;
  if (PUNCT_ONLY_RE.test(clean)) return false;
  if (ARABIC_WORD_RE.test(clean)) return false;
  if (DECIMAL_SPEC_RE.test(clean)) return false;
  if (isDimensionSpec(clean)) return false;
  if (YEAR_RE.test(clean) || RANGE_YEAR_RE.test(clean) || SHORT_YEAR_RANGE_RE.test(clean)) return false;
  if (INVALID_OEM_SPEC_RE.test(clean)) return false;
  if (EXCLUDED_TOKENS.has(clean.toUpperCase())) return false;
  if (FOUR_DIGIT_OEM_RE.test(clean)) return Boolean(options.allowFourDigit);
  if (/^\d{1,3}$/.test(clean)) return false;
  if (!/[A-Za-z0-9]{3}/.test(clean.replace(/[-/.]/g, ''))) return false;
  return true;
}
