import { and, desc, eq, gte, isNull, lt, ne, sql } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, processingTasks } from '../../../db/schema/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';
import type { CatalogFileType } from '../domain/file-validator';
import {
  MANUAL_CATALOG_HASH,
  countAllMemoryActiveCatalogs,
  countMemoryActiveCatalogs,
  countMemoryMonthlyUploads,
  findMemoryActiveByHash,
  findMemoryCatalogById,
  findMemoryCatalogForUser,
  getMemoryCatalogsMap,
  insertMemoryCatalogWithTask,
  listCompletedMemoryCatalogs,
  listMemoryCatalogsByUser,
  softDeleteMemoryCatalog,
  type CatalogRecord,
  type CreateCatalogInput,
  type ProcessingTaskRecord,
} from './catalog-memory-store';
import { ProcessingTaskRepository } from './task-repository';

export type { CatalogRecord, CreateCatalogInput, ProcessingTaskRecord };

const logger = createLogger('catalog-repository');

export function toCatalogRecord(row: typeof catalogs.$inferSelect): CatalogRecord {
  const fileType: CatalogFileType =
    row.fileType === 'PDF' || row.fileType === 'Word' ? row.fileType : 'Excel';
  return {
    id: row.id,
    userId: row.userId,
    supplierId: row.supplierId,
    supplierName: null,
    partsCount: 0,
    status: row.status,
    fileHash: row.fileHash,
    storedBytes: row.storedBytes,
    originalFilename: row.originalFilename,
    fileSizeBytes: row.fileSizeBytes,
    fileType,
    issuedAt: row.issuedAt,
    firstPageMetadataIncomplete: row.firstPageMetadataIncomplete,
    headerFingerprint: row.headerFingerprint ?? null,
    headerPhones: row.headerPhones ?? [],
    supplierSource: (row.supplierSource as CatalogRecord['supplierSource']) ?? null,
    issuedAtSource: (row.issuedAtSource as CatalogRecord['issuedAtSource']) ?? null,
    supplierWarning: row.supplierWarning ?? null,
    uploadedAt: row.uploadedAt,
    processingError: row.processingError,
    deletedAt: row.deletedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function softDeleteCatalogRow(
  id: string,
  userId?: string,
): Promise<CatalogRecord | null> {
  const now = new Date();
  try {
    const db = getDb();
    const conditions = userId
      ? and(eq(catalogs.id, id), eq(catalogs.userId, userId), isNull(catalogs.deletedAt))
      : and(eq(catalogs.id, id), isNull(catalogs.deletedAt));
    const rows = await db
      .update(catalogs)
      .set({ deletedAt: now, updatedAt: now })
      .where(conditions)
      .returning();
    return rows[0] ? toCatalogRecord(rows[0]) : null;
  } catch (err: unknown) {
    handleRepositoryFallback(logger, 'catalogs.softDelete', err);
    if (userId) return softDeleteMemoryCatalog(id, userId);
    const map = getMemoryCatalogsMap();
    const existing = map.get(id);
    if (!existing || existing.deletedAt !== null) return null;
    const updated: CatalogRecord = { ...existing, deletedAt: now, updatedAt: now };
    map.set(id, updated);
    return updated;
  }
}

export class CatalogRepository extends ProcessingTaskRepository {
  async findActiveByHash(fileHash: string): Promise<CatalogRecord | null> {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(catalogs)
        .where(and(eq(catalogs.fileHash, fileHash), isNull(catalogs.deletedAt)))
        .limit(1);
      const row = rows[0];
      return row ? toCatalogRecord(row) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.findActiveByHash', err);
      return findMemoryActiveByHash(fileHash);
    }
  }

  async countMonthlyUploads(userId: string, startUtc: Date, endUtc: Date): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(catalogs)
        .where(and(eq(catalogs.userId, userId), gte(catalogs.uploadedAt, startUtc), lt(catalogs.uploadedAt, endUtc)));
      return Number(rows[0]?.total ?? 0);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.countMonthlyUploads', err);
      return countMemoryMonthlyUploads(userId, startUtc, endUtc);
    }
  }

  async countActiveCatalogs(userId: string): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(catalogs)
        .where(and(eq(catalogs.userId, userId), isNull(catalogs.deletedAt)));
      return Number(rows[0]?.total ?? 0);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.countActiveCatalogs', err);
      return countMemoryActiveCatalogs(userId);
    }
  }

  async insertCatalogWithTask(
    input: CreateCatalogInput,
  ): Promise<{ catalog: CatalogRecord; task: ProcessingTaskRecord }> {
    try {
      const db = getDb();
      return await db.transaction(async (tx) => {
        const catRows = await tx
          .insert(catalogs)
          .values({
            userId: input.userId,
            fileHash: input.fileHash,
            storedBytes: input.storedBytes,
            originalFilename: input.originalFilename,
            fileSizeBytes: input.fileSizeBytes,
            fileType: input.fileType,
            status: 'uploaded',
          })
          .returning();
        const catRow = catRows[0];
        if (!catRow) throw new Error('Failed to insert catalog');
        const taskRows = await tx
          .insert(processingTasks)
          .values({ catalogId: catRow.id, status: 'pending' })
          .returning();
        const taskRow = taskRows[0];
        if (!taskRow) throw new Error('Failed to insert processing task');
        return { catalog: toCatalogRecord(catRow), task: taskRow };
      });
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.insertCatalogWithTask', err);
      return insertMemoryCatalogWithTask(input);
    }
  }

  async listByUser(userId: string): Promise<CatalogRecord[]> {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(catalogs)
        .where(and(eq(catalogs.userId, userId), isNull(catalogs.deletedAt)))
        .orderBy(desc(catalogs.uploadedAt));
      return rows.map(toCatalogRecord);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.listByUser', err);
      return listMemoryCatalogsByUser(userId);
    }
  }

  async findById(id: string): Promise<CatalogRecord | null> {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(catalogs)
        .where(and(eq(catalogs.id, id), isNull(catalogs.deletedAt)))
        .limit(1);
      const row = rows[0];
      return row ? toCatalogRecord(row) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.findById', err);
      return findMemoryCatalogById(id);
    }
  }

  async findByIdForUser(id: string, userId: string): Promise<CatalogRecord | null> {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(catalogs)
        .where(and(eq(catalogs.id, id), eq(catalogs.userId, userId), isNull(catalogs.deletedAt)))
        .limit(1);
      const row = rows[0];
      return row ? toCatalogRecord(row) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.findByIdForUser', err);
      return findMemoryCatalogForUser(id, userId);
    }
  }

  async softDelete(id: string, userId: string): Promise<CatalogRecord | null> {
    return softDeleteCatalogRow(id, userId);
  }

  async countAllActive(): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(catalogs)
        .where(
          and(
            isNull(catalogs.deletedAt),
            eq(catalogs.status, 'completed'),
            ne(catalogs.fileHash, MANUAL_CATALOG_HASH),
          ),
        );
      return Number(rows[0]?.total ?? 0);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.countAllActive', err);
      return countAllMemoryActiveCatalogs();
    }
  }

  async listCompletedActive(limit?: number): Promise<CatalogRecord[]> {
    try {
      const db = getDb();
      const query = db
        .select()
        .from(catalogs)
        .where(
          and(
            isNull(catalogs.deletedAt),
            eq(catalogs.status, 'completed'),
            ne(catalogs.fileHash, MANUAL_CATALOG_HASH),
          ),
        )
        .orderBy(desc(catalogs.updatedAt), desc(catalogs.uploadedAt));
      const rows = typeof limit === 'number' ? await query.limit(limit) : await query;
      return rows.map(toCatalogRecord);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.listCompletedActive', err);
      return listCompletedMemoryCatalogs(limit);
    }
  }
}
