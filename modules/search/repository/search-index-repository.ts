import { and, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, parts } from '../../../db/schema/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';

const logger = createLogger('search-index-repository');

declare global {
  var __wafarSearchIndexedCatalogs: Map<string, number> | undefined;
}

const memoryIndexedCatalogs = (globalThis.__wafarSearchIndexedCatalogs ??= new Map<string, number>());

export class SearchIndexRepository {
  async ensurePostgresSearchIndexes(): Promise<void> {
    const db = getDb();
    await db.execute(sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS parts_fts_arabic_idx ON parts
      USING gin (
        to_tsvector(
          'arabic',
          coalesce(item_name, '') || ' ' ||
          coalesce(item_number, '') || ' ' ||
          coalesce(original_number, '') || ' ' ||
          coalesce(car_model, '') || ' ' ||
          coalesce(type, '')
        )
      )
    `);
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS parts_original_number_trgm_idx ON parts USING gin (original_number gin_trgm_ops)`,
    );
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS parts_item_number_trgm_idx ON parts USING gin (item_number gin_trgm_ops)`,
    );
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS parts_item_name_trgm_idx ON parts USING gin (item_name gin_trgm_ops)`,
    );
  }

  async indexCatalog(catalogId: string): Promise<number> {
    try {
      await this.ensurePostgresSearchIndexes();
      const db = getDb();
      const rows = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(parts)
        .innerJoin(catalogs, eq(parts.catalogId, catalogs.id))
        .where(and(eq(parts.catalogId, catalogId), isNull(catalogs.deletedAt)));
      const total = rows[0]?.total ?? 0;
      memoryIndexedCatalogs.set(catalogId, total);
      return total;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'search.indexCatalog', err);
      const rawParts: unknown = Reflect.get(globalThis, '__wafarParts');
      let count = 0;
      if (rawParts instanceof Map) {
        for (const rec of rawParts.values()) {
          if (rec && typeof rec === 'object' && (rec as { catalogId?: unknown }).catalogId === catalogId) {
            count += 1;
          }
        }
      }
      memoryIndexedCatalogs.set(catalogId, count);
      return count;
    }
  }

  async unindexCatalog(catalogId: string): Promise<void> {
    try {
      const db = getDb();
      await db.execute(sql`ANALYZE parts`);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'search.unindexCatalog', err);
    } finally {
      memoryIndexedCatalogs.delete(catalogId);
    }
  }

  isCatalogIndexedInMemory(catalogId: string): boolean {
    return memoryIndexedCatalogs.has(catalogId);
  }
}
