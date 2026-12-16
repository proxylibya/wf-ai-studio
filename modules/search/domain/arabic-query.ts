import { ilike, or, sql, type SQL } from 'drizzle-orm';
import { parts } from '../../../db/schema/index';

const ARABIC_DIACRITICS_RE = /[\u064B-\u0652\u0670]/g;

export function normalizeArabicSearchText(input: string): string {
  return input
    .trim()
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function stemArabicToken(token: string): string {
  let word = normalizeArabicSearchText(token);
  if (word.length > 4 && word.startsWith('ال')) {
    word = word.slice(2);
  }
  const suffixes = ['يات', 'ات', 'ون', 'ين', 'ان', 'يه', 'ه', 'ي'];
  for (const suffix of suffixes) {
    if (word.length - suffix.length >= 3 && word.endsWith(suffix)) {
      word = word.slice(0, -suffix.length);
      break;
    }
  }
  return word;
}

function tokenizeArabicSearchQuery(query: string): string[] {
  const normalized = normalizeArabicSearchText(query);
  if (!normalized) return [];
  return normalized.split(' ').filter((token) => token.length > 0);
}

export function matchesArabicTokensInMemory(haystack: string, query: string): boolean {
  const tokens = tokenizeArabicSearchQuery(query);
  if (tokens.length === 0) return true;
  const normalizedHaystack = normalizeArabicSearchText(haystack);
  const haystackWords = normalizedHaystack.split(/[\s\-_/.,()]+/).filter(Boolean);
  const stemmedHaystackWords = haystackWords.map(stemArabicToken);

  return tokens.every((token) => {
    if (normalizedHaystack.includes(token)) return true;
    const stem = stemArabicToken(token);
    if (stem.length < 3) return false;
    return stemmedHaystackWords.some((word) => word === stem || word.includes(stem));
  });
}

export function buildPostgresSearchCondition(query: string): SQL | undefined {
  const trimmed = query.trim();
  if (!trimmed) return undefined;
  const pattern = `%${trimmed}%`;
  return or(
    ilike(parts.itemNumber, pattern),
    ilike(parts.itemName, pattern),
    ilike(parts.originalNumber, pattern),
    sql`to_tsvector(
      'arabic',
      coalesce(${parts.itemName}, '') || ' ' ||
      coalesce(${parts.itemNumber}, '') || ' ' ||
      coalesce(${parts.originalNumber}, '') || ' ' ||
      coalesce(${parts.carModel}, '') || ' ' ||
      coalesce(${parts.type}, '')
    ) @@ plainto_tsquery('arabic', ${trimmed})`,
  );
}
