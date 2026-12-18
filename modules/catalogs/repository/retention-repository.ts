import { and, inArray, isNull, lt, ne } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, processingTasks } from '../../../db/schema/index';
import {
  MANUAL_CATALOG_HASH,
  softDeleteExpiredMemoryCatalogs,
  type CatalogRecord,
} from './catalog-memory-store';
import { toCatalogRecord } from './catalog-repository';

export class CatalogRetentionRepository {
  async softDeleteExpiredCatalogs(cutoff: Date, now: Date = new Date()): Promise<CatalogRecord[]> {
    try {
      const db = getDb();
      return await db.transaction(async (tx) => {
        const rows = await tx
          .update(catalogs)
          .set({ deletedAt: now, updatedAt: now })
          .where(
            and(
              isNull(catalogs.deletedAt),
              lt(catalogs.uploadedAt, cutoff),
              ne(catalogs.fileHash, MANUAL_CATALOG_HASH),
            ),
          )
          .returning();
        if (rows.length === 0) return [];
        const expiredIds = rows.map((row) => row.id);
        await tx
          .update(processingTasks)
          .set({ status: 'failed', updatedAt: now })
          .where(
            and(
              inArray(processingTasks.catalogId, expiredIds),
              inArray(processingTasks.status, ['pending', 'running']),
            ),
          );
        return rows.map(toCatalogRecord);
      });
    } catch {
      return softDeleteExpiredMemoryCatalogs(cutoff, now);
    }
  }
}
