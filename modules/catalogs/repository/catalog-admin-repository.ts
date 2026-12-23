import crypto from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs } from '../../../db/schema/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';
import { MANUAL_CATALOG_HASH, getMemoryCatalogsMap, type CatalogRecord } from './catalog-memory-store';
import { softDeleteCatalogRow, toCatalogRecord } from './catalog-repository';

const logger = createLogger('catalog-admin-repository');

function updateMemoryCatalog(
  id: string,
  patch: Partial<
    Pick<
      CatalogRecord,
      | 'deletedAt'
      | 'status'
      | 'supplierId'
      | 'issuedAt'
      | 'firstPageMetadataIncomplete'
      | 'headerFingerprint'
      | 'headerPhones'
      | 'supplierSource'
      | 'issuedAtSource'
      | 'supplierWarning'
      | 'processingError'
    >
  >,
): CatalogRecord | null {
  const map = getMemoryCatalogsMap();
  const row = map.get(id);
  if (!row || row.deletedAt !== null) return null;
  const updated: CatalogRecord = { ...row, ...patch, updatedAt: new Date() };
  map.set(id, updated);
  return updated;
}

export class CatalogAdminRepository {
  async listAllActive(): Promise<CatalogRecord[]> {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(catalogs)
        .where(isNull(catalogs.deletedAt))
        .orderBy(desc(catalogs.uploadedAt));
      return rows.map(toCatalogRecord);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.adminListAllActive', err);
      return [...getMemoryCatalogsMap().values()]
        .filter((row) => row.deletedAt === null)
        .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
    }
  }

  async softDeleteAny(id: string): Promise<CatalogRecord | null> {
    return softDeleteCatalogRow(id);
  }

  async updateAfterReprocess(
    id: string,
    meta: {
      supplierId: string | null;
      issuedAt: Date | null;
      firstPageMetadataIncomplete: boolean;
      headerFingerprint?: string | null;
      headerPhones?: string[];
      supplierSource?: CatalogRecord['supplierSource'];
      issuedAtSource?: CatalogRecord['issuedAtSource'];
      supplierWarning?: string | null;
    },
  ): Promise<CatalogRecord | null> {
    const now = new Date();
    const patch = {
      status: 'completed' as const,
      supplierId: meta.supplierId,
      issuedAt: meta.issuedAt,
      firstPageMetadataIncomplete: meta.firstPageMetadataIncomplete,
      ...(meta.headerFingerprint !== undefined ? { headerFingerprint: meta.headerFingerprint } : {}),
      ...(meta.headerPhones !== undefined ? { headerPhones: meta.headerPhones } : {}),
      ...(meta.supplierSource !== undefined ? { supplierSource: meta.supplierSource } : {}),
      ...(meta.issuedAtSource !== undefined ? { issuedAtSource: meta.issuedAtSource } : {}),
      ...(meta.supplierWarning !== undefined ? { supplierWarning: meta.supplierWarning } : {}),
      processingError: null,
    };
    try {
      const db = getDb();
      const rows = await db
        .update(catalogs)
        .set({ ...patch, updatedAt: now })
        .where(and(eq(catalogs.id, id), isNull(catalogs.deletedAt)))
        .returning();
      return rows[0] ? toCatalogRecord(rows[0]) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.adminUpdateAfterReprocess', err);
      return updateMemoryCatalog(id, patch);
    }
  }

  async updateMetadata(
    id: string,
    meta: {
      supplierId: string;
      issuedAt: Date | null;
      firstPageMetadataIncomplete: boolean;
      supplierSource?: CatalogRecord['supplierSource'];
      issuedAtSource?: CatalogRecord['issuedAtSource'];
      supplierWarning?: string | null;
    },
  ): Promise<CatalogRecord | null> {
    const now = new Date();
    try {
      const db = getDb();
      const rows = await db
        .update(catalogs)
        .set({ ...meta, updatedAt: now })
        .where(and(eq(catalogs.id, id), isNull(catalogs.deletedAt)))
        .returning();
      return rows[0] ? toCatalogRecord(rows[0]) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.adminUpdateMetadata', err);
      return updateMemoryCatalog(id, meta);
    }
  }

  async findOrCreateManualCatalog(adminUserId: string): Promise<CatalogRecord> {
    try {
      const db = getDb();
      const existing = await db
        .select()
        .from(catalogs)
        .where(and(eq(catalogs.fileHash, MANUAL_CATALOG_HASH), isNull(catalogs.deletedAt)))
        .limit(1);
      if (existing[0]) return toCatalogRecord(existing[0]);
      const inserted = await db
        .insert(catalogs)
        .values({
          userId: adminUserId,
          status: 'completed',
          fileHash: MANUAL_CATALOG_HASH,
          storedBytes: 'manual://admin',
          originalFilename: 'إضافات يدوية — الإدارة',
          fileSizeBytes: 0,
          fileType: 'Excel',
        })
        .returning();
      if (!inserted[0]) throw new Error('Failed to create manual admin catalog');
      return toCatalogRecord(inserted[0]);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'catalogs.adminFindOrCreateManual', err);
      return findOrCreateMemoryManualCatalog(adminUserId);
    }
  }
}

function findOrCreateMemoryManualCatalog(adminUserId: string): CatalogRecord {
  const map = getMemoryCatalogsMap();
  for (const row of map.values()) {
    if (row.fileHash === MANUAL_CATALOG_HASH && row.deletedAt === null) return row;
  }
  const now = new Date();
  const created: CatalogRecord = {
    id: crypto.randomUUID(),
    userId: adminUserId,
    supplierId: null,
    supplierName: null,
    partsCount: 0,
    status: 'completed',
    fileHash: MANUAL_CATALOG_HASH,
    storedBytes: 'manual://admin',
    originalFilename: 'إضافات يدوية — الإدارة',
    fileSizeBytes: 0,
    fileType: 'Excel',
    issuedAt: null,
    firstPageMetadataIncomplete: false,
    headerFingerprint: null,
    headerPhones: [],
    supplierSource: null,
    issuedAtSource: null,
    supplierWarning: null,
    uploadedAt: now,
    processingError: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  map.set(created.id, created);
  return created;
}
