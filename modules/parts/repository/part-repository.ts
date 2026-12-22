import crypto from 'node:crypto';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, parts } from '../../../db/schema/index';
import { PartFamilyKeySchema } from '../../../shared/contracts/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';
import { countActiveMemoryParts, findActiveMemoryPartsByIds } from '../domain/search-memory';
import type { CartPartSummary, NewPartInsert, PartRecord } from '../domain/price-dto';

const logger = createLogger('part-repository');

export type { CartPartSummary, NewPartInsert, PartRecord };

declare global {
  var __wafarParts: Map<string, PartRecord> | undefined;
}

const memoryParts = (globalThis.__wafarParts ??= new Map<string, PartRecord>());
const INSERT_BATCH_SIZE = 500;

function replaceMemoryParts(catalogId: string, rows: NewPartInsert[]): number {
  for (const [id, row] of memoryParts.entries()) {
    if (row.catalogId === catalogId) memoryParts.delete(id);
  }
  const now = new Date();
  for (const row of rows) {
    const id = crypto.randomUUID();
    memoryParts.set(id, { ...row, id, createdAt: now, updatedAt: now });
  }
  return rows.length;
}

export class PartRepository {
  async replaceCatalogParts(catalogId: string, rows: NewPartInsert[]): Promise<number> {
    try {
      const db = getDb();
      return await db.transaction(async (tx) => {
        await tx.delete(parts).where(eq(parts.catalogId, catalogId));
        for (let i = 0; i < rows.length; i += INSERT_BATCH_SIZE) {
          const batch = rows.slice(i, i + INSERT_BATCH_SIZE);
          if (batch.length > 0) await tx.insert(parts).values(batch);
        }
        return rows.length;
      });
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.replaceCatalogParts', err);
      return replaceMemoryParts(catalogId, rows);
    }
  }

  async countByCatalogIds(catalogIds: string[]): Promise<Map<string, number>> {
    const unique = [...new Set(catalogIds.filter((id) => id.length > 0))];
    const map = new Map<string, number>();
    if (unique.length === 0) return map;
    try {
      const db = getDb();
      const rows = await db
        .select({ catalogId: parts.catalogId, total: sql<number>`count(*)::int` })
        .from(parts)
        .where(inArray(parts.catalogId, unique))
        .groupBy(parts.catalogId);
      for (const row of rows) map.set(row.catalogId, Number(row.total));
      return map;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.countByCatalogIds', err);
      for (const part of memoryParts.values()) {
        if (unique.includes(part.catalogId)) {
          map.set(part.catalogId, (map.get(part.catalogId) ?? 0) + 1);
        }
      }
      return map;
    }
  }

  async countAllActive(): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(parts)
        .innerJoin(catalogs, eq(parts.catalogId, catalogs.id))
        .where(and(isNull(catalogs.deletedAt), eq(catalogs.status, 'completed')));
      return rows[0]?.total ?? 0;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.countAllActive', err);
      return countActiveMemoryParts();
    }
  }

  async findActiveSummariesByIds(partIds: string[]): Promise<CartPartSummary[]> {
    const unique = [...new Set(partIds.filter((id) => id.length > 0))];
    if (unique.length === 0) return [];
    try {
      const db = getDb();
      const rows = await db
        .select({
          id: parts.id,
          catalogId: parts.catalogId,
          supplierId: parts.supplierId,
          itemNumber: parts.itemNumber,
          itemName: parts.itemName,
          carModel: parts.carModel,
          originalNumber: parts.originalNumber,
          type: parts.type,
          family: parts.family,
          createdAt: parts.createdAt,
        })
        .from(parts)
        .innerJoin(catalogs, eq(parts.catalogId, catalogs.id))
        .where(and(inArray(parts.id, unique), isNull(catalogs.deletedAt), eq(catalogs.status, 'completed')));
      return rows.map((row) => ({ ...row, family: PartFamilyKeySchema.catch('engine').parse(row.family) }));
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.findActiveSummariesByIds', err);
      return findActiveMemoryPartsByIds(unique);
    }
  }
}
