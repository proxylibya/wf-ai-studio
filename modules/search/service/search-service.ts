import {
  buildPostgresSearchCondition,
  matchesArabicTokensInMemory,
  normalizeArabicSearchText,
} from '../domain/arabic-query';
import { createLogger } from '../../../shared/logger';
import { SearchIndexRepository } from '../repository/search-index-repository';

const logger = createLogger('search');

export async function indexCatalog(
  catalogId: string,
  repo: SearchIndexRepository = new SearchIndexRepository(),
): Promise<{ indexedCount: number }> {
  const indexedCount = await repo.indexCatalog(catalogId);
  logger.info('Catalog indexed for search', { catalogId, indexedCount });
  return { indexedCount };
}

export async function unindexCatalog(
  catalogId: string,
  repo: SearchIndexRepository = new SearchIndexRepository(),
): Promise<void> {
  await repo.unindexCatalog(catalogId);
  logger.info('Catalog removed from search index', { catalogId });
}

export function searchIndexedParts(query: string) {
  return {
    postgresCondition: buildPostgresSearchCondition(query),
    matchesText: (haystack: string) => matchesArabicTokensInMemory(haystack, query),
    normalizedQuery: normalizeArabicSearchText(query),
  };
}

