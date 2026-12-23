import { ilike, or, sql, type SQL } from 'drizzle-orm';
import { parts } from '../../../db/schema/index';
import {
  buildReversedOemVariant,
  expandArabicTokenSynonyms,
  normalizeArabicKey,
} from '../../../shared/arabic-orthography';

export function normalizeArabicSearchText(input: string): string {
  return normalizeArabicKey(input);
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

function tokenMatchesHaystack(
  rawToken: string,
  normalizedHaystack: string,
  stemmedHaystackWords: string[],
): boolean {
  const variants = new Set(expandArabicTokenSynonyms(rawToken));
  const reversedOem = buildReversedOemVariant(rawToken);
  if (reversedOem) variants.add(reversedOem.toLowerCase());

  for (const variant of variants) {
    if (normalizedHaystack.includes(variant)) return true;
    const stem = stemArabicToken(variant);
    if (stem.length >= 3 && stemmedHaystackWords.some((word) => word === stem || word.includes(stem))) {
      return true;
    }
  }
  return false;
}

export function matchesArabicTokensInMemory(haystack: string, query: string): boolean {
  const tokens = tokenizeArabicSearchQuery(query);
  if (tokens.length === 0) return true;
  const normalizedHaystack = normalizeArabicSearchText(haystack);
  const haystackWords = normalizedHaystack.split(/[\s\-_/.,()]+/).filter(Boolean);
  const stemmedHaystackWords = haystackWords.map(stemArabicToken);
  return tokens.every((token) => tokenMatchesHaystack(token, normalizedHaystack, stemmedHaystackWords));
}

export function buildPostgresSearchCondition(query: string): SQL | undefined {
  const trimmed = query.trim();
  if (!trimmed) return undefined;
  const tokens = tokenizeArabicSearchQuery(trimmed);
  const patterns = new Set<string>([trimmed, ...tokens.flatMap((t) => expandArabicTokenSynonyms(t))]);
  const reversedOem = buildReversedOemVariant(trimmed);
  if (reversedOem) patterns.add(reversedOem);

  const clauses: SQL[] = [];
  for (const term of patterns) {
    const pattern = `%${term}%`;
    clauses.push(
      ilike(parts.itemNumber, pattern),
      ilike(parts.itemName, pattern),
      ilike(parts.originalNumber, pattern),
      ilike(parts.carModel, pattern),
    );
  }
  clauses.push(
    sql`to_tsvector(
      'arabic',
      coalesce(${parts.itemName}, '') || ' ' ||
      coalesce(${parts.itemNumber}, '') || ' ' ||
      coalesce(${parts.originalNumber}, '') || ' ' ||
      coalesce(${parts.carModel}, '') || ' ' ||
      coalesce(${parts.type}, '')
    ) @@ plainto_tsquery('arabic', ${trimmed})`,
  );
  return or(...clauses);
}
