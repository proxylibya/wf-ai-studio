import { normalizeDigitsAndSpaces } from './text-quality';

const SIDE_TOKEN_RE = /(?:^|[\s(/])(?:LH\+RH|L\+R|LH|RH|L\.H|R\.H|L\/R|R\/L)(?=$|[\s)/])/gi;
const EMPTY_PARENS_RE = /\(\s*[-/+]*\s*\)/g;
const MULTI_SEP_RE = /\s*(?:\/\/+|\|\|+|[–—])\s*/g;
const EDGE_PUNCT_RE = /^[\s/\\|:,;+\-–—]+|[\s/\\|:,;+\-–—]+$/g;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripExactToken(text: string, token: string): string {
  const clean = token.trim();
  if (clean.length < 2) return text;
  const escaped = escapeRegExp(clean);
  const re = new RegExp(`(^|[\\s(/'"«»])${escaped}(?=$|[\\s)/'"«»])`, 'gi');
  return text.replace(re, '$1');
}

function stripInlineBrandAndOrigin(
  text: string,
  extractedType: string,
  brandRe: RegExp,
  originRe: RegExp,
): string {
  let out = text;
  if (extractedType) {
    const brandMatch = brandRe.exec(text);
    if (brandMatch?.[1]) out = stripExactToken(out, brandMatch[1]);
    const originMatch = originRe.exec(text);
    if (originMatch?.[0] && !/[\u0600-\u06ff]{2,}\s+/.test(originMatch[0]) && extractedType.includes(originMatch[0].replace(/كورى/g, 'كوري'))) {
      out = stripExactToken(out, originMatch[0]);
    }
  }
  return out;
}

export interface CleanItemNameInput {
  rawItemName: string;
  originalNumber: string;
  normalizedType: string;
  brandRe: RegExp;
  originRe: RegExp;
}

export function buildCleanItemName(input: CleanItemNameInput): string {
  let out = input.rawItemName;
  if (input.originalNumber && input.originalNumber.length >= 4) {
    out = stripExactToken(out, input.originalNumber);
  }
  out = out.replace(SIDE_TOKEN_RE, ' ');
  out = stripInlineBrandAndOrigin(out, input.normalizedType, input.brandRe, input.originRe);
  out = out
    .replace(EMPTY_PARENS_RE, ' ')
    .replace(MULTI_SEP_RE, ' ')
    .replace(EDGE_PUNCT_RE, '');
  const cleaned = normalizeDigitsAndSpaces(out);
  return cleaned.length >= 2 ? cleaned : input.rawItemName;
}
