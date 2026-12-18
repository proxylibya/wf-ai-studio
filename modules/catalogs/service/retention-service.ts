import { removeBookmarksByCatalog } from '../../bookmarks/index';
import { unindexCatalog } from '../../search/index';
import { LIMITS } from '../../../shared/constants';
import { createLogger } from '../../../shared/logger';
import { computeRetentionCutoff } from '../domain/retention';
import { CatalogRetentionRepository } from '../repository/retention-repository';

const logger = createLogger('catalogs-retention');

export interface PurgeExpiredCatalogsInput {
  now?: Date;
  retentionDays?: number;
  repo?: CatalogRetentionRepository;
}

export interface PurgeExpiredCatalogsResult {
  cutoff: string;
  deletedCount: number;
  deletedIds: string[];
}

export async function purgeExpiredCatalogs(
  input: PurgeExpiredCatalogsInput = {},
): Promise<PurgeExpiredCatalogsResult> {
  const now = input.now ?? new Date();
  const retentionDays = input.retentionDays ?? LIMITS.RETENTION_DAYS;
  const repo = input.repo ?? new CatalogRetentionRepository();
  const cutoff = computeRetentionCutoff(now, retentionDays);
  const expired = await repo.softDeleteExpiredCatalogs(cutoff, now);

  for (const catalog of expired) {
    await unindexCatalog(catalog.id);
    await removeBookmarksByCatalog(catalog.id);
  }

  logger.info('Catalog retention pass completed', {
    cutoff: cutoff.toISOString(),
    deletedCount: expired.length,
  });

  return {
    cutoff: cutoff.toISOString(),
    deletedCount: expired.length,
    deletedIds: expired.map((c) => c.id),
  };
}
