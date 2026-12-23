import crypto from 'node:crypto';
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, parts, suppliers } from '../../../db/schema/index';
import type { AdminListQuery, AdminPartItemDto } from '../../../shared/contracts/index';
import { PartFamilyKeySchema } from '../../../shared/contracts/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';
import type { PartRecord } from '../domain/price-dto';
import { readGlobalMap } from '../domain/search-memory';
import { buildPartSortOrder } from './part-search-repository';

const logger = createLogger('part-admin-repository');

export interface AdminPartMutationValues {
  catalogId: string;
  supplierId: string;
  itemNumber: string;
  itemName: string;
  carModel: string | null;
  originalNumber: string;
  type: string;
  family: string;
  pricePrimary: string | null;
  priceSecondaryAmount: string | null;
  priceSecondaryLabel: string | null;
}

function toAdminPartDto(row: {
  id: string;
  catalogId: string;
  catalogName: string;
  supplierId: string | null;
  supplierName: string | null;
  itemNumber: string;
  itemName: string;
  carModel: string | null;
  originalNumber: string;
  type: string;
  pricePrimary: string | null;
  priceSecondaryAmount: string | null;
  priceSecondaryLabel: string | null;
  family: string;
  createdAt: Date;
}): AdminPartItemDto {
  return {
    id: row.id,
    catalogId: row.catalogId,
    catalogName: row.catalogName,
    supplierId: row.supplierId ?? '',
    supplierName: row.supplierName ?? 'غير محدد',
    itemNumber: row.itemNumber,
    itemName: row.itemName,
    carModel: row.carModel,
    originalNumber: row.originalNumber,
    type: row.type,
    pricePrimary: row.pricePrimary,
    priceSecondaryAmount: row.priceSecondaryAmount,
    priceSecondaryLabel: row.priceSecondaryLabel,
    family: PartFamilyKeySchema.catch('engine').parse(row.family),
    createdAt: row.createdAt.toISOString(),
  };
}

function buildAdminPartOrder(sort: string, dir: 'asc' | 'desc') {
  if (sort === 'catalogName') {
    return [dir === 'asc' ? asc(catalogs.originalFilename) : desc(catalogs.originalFilename), desc(parts.createdAt)];
  }
  return buildPartSortOrder(sort, dir);
}

function listMemoryAdminParts(query: AdminListQuery): { items: AdminPartItemDto[]; totalCount: number } {
  const partsMap = readGlobalMap<PartRecord>('__wafarParts');
  const catsMap = readGlobalMap<{ id: string; originalFilename: string; deletedAt: Date | null }>('__wafarCatalogs');
  const supsMap = readGlobalMap<{ id: string; name: string }>('__wafarSuppliers');
  const needle = query.q.trim().toLowerCase();
  const rows: AdminPartItemDto[] = [];
  for (const part of partsMap.values()) {
    const cat = catsMap.get(part.catalogId);
    if (cat && cat.deletedAt !== null) continue;
    const catalogName = cat?.originalFilename ?? 'كتالوج غير معروف';
    const supplierName = part.supplierId ? (supsMap.get(part.supplierId)?.name ?? 'غير محدد') : 'غير محدد';
    const haystack = `${part.itemNumber} ${part.itemName} ${part.originalNumber} ${part.carModel ?? ''} ${part.type} ${supplierName} ${catalogName}`.toLowerCase();
    if (needle && !haystack.includes(needle)) continue;
    rows.push(toAdminPartDto({ ...part, catalogName, supplierName }));
  }
  rows.sort((a, b) => compareAdminPartDtos(a, b, query.sort, query.dir));
  const offset = (query.page - 1) * query.pageSize;
  return { items: rows.slice(offset, offset + query.pageSize), totalCount: rows.length };
}

function compareAdminPartDtos(a: AdminPartItemDto, b: AdminPartItemDto, sort: string, dir: 'asc' | 'desc'): number {
  const factor = dir === 'asc' ? 1 : -1;
  switch (sort) {
    case 'itemNumber':
    case 'itemName':
    case 'originalNumber':
    case 'supplierName':
    case 'catalogName':
      return a[sort].localeCompare(b[sort], 'ar') * factor;
    case 'carModel':
      return (a.carModel ?? '').localeCompare(b.carModel ?? '', 'ar') * factor;
    case 'pricePrimary':
      if (a.pricePrimary === null && b.pricePrimary === null) return 0;
      if (a.pricePrimary === null) return 1;
      if (b.pricePrimary === null) return -1;
      return (Number(a.pricePrimary) - Number(b.pricePrimary)) * factor;
    default:
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * factor;
  }
}

export class PartAdminRepository {
  async list(query: AdminListQuery): Promise<{ items: AdminPartItemDto[]; totalCount: number }> {
    try {
      const db = getDb();
      const filters: SQL[] = [isNull(catalogs.deletedAt)];
      if (query.q.trim()) {
        const pattern = `%${query.q.trim()}%`;
        const searchCond = or(
          ilike(parts.itemNumber, pattern),
          ilike(parts.itemName, pattern),
          ilike(parts.originalNumber, pattern),
          ilike(parts.carModel, pattern),
          ilike(suppliers.name, pattern),
          ilike(catalogs.originalFilename, pattern),
        );
        if (searchCond) filters.push(searchCond);
      }
      const whereClause = and(...filters);
      const offset = (query.page - 1) * query.pageSize;
      const [countRows, dataRows] = await Promise.all([
        db.select({ total: sql<number>`count(*)::int` }).from(parts).innerJoin(catalogs, eq(parts.catalogId, catalogs.id)).leftJoin(suppliers, eq(parts.supplierId, suppliers.id)).where(whereClause),
        db.select({ id: parts.id, catalogId: parts.catalogId, catalogName: catalogs.originalFilename, supplierId: parts.supplierId, supplierName: suppliers.name, itemNumber: parts.itemNumber, itemName: parts.itemName, carModel: parts.carModel, originalNumber: parts.originalNumber, type: parts.type, pricePrimary: parts.pricePrimary, priceSecondaryAmount: parts.priceSecondaryAmount, priceSecondaryLabel: parts.priceSecondaryLabel, family: parts.family, createdAt: parts.createdAt })
          .from(parts).innerJoin(catalogs, eq(parts.catalogId, catalogs.id)).leftJoin(suppliers, eq(parts.supplierId, suppliers.id))
          .where(whereClause).orderBy(...buildAdminPartOrder(query.sort, query.dir)).limit(query.pageSize).offset(offset),
      ]);
      return { items: dataRows.map(toAdminPartDto), totalCount: countRows[0]?.total ?? 0 };
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.adminList', err);
      return listMemoryAdminParts(query);
    }
  }

  async findById(id: string): Promise<AdminPartItemDto | null> {
    try {
      const db = getDb();
      const rows = await db
        .select({ id: parts.id, catalogId: parts.catalogId, catalogName: catalogs.originalFilename, supplierId: parts.supplierId, supplierName: suppliers.name, itemNumber: parts.itemNumber, itemName: parts.itemName, carModel: parts.carModel, originalNumber: parts.originalNumber, type: parts.type, pricePrimary: parts.pricePrimary, priceSecondaryAmount: parts.priceSecondaryAmount, priceSecondaryLabel: parts.priceSecondaryLabel, family: parts.family, createdAt: parts.createdAt })
        .from(parts).innerJoin(catalogs, eq(parts.catalogId, catalogs.id)).leftJoin(suppliers, eq(parts.supplierId, suppliers.id))
        .where(eq(parts.id, id)).limit(1);
      return rows[0] ? toAdminPartDto(rows[0]) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.adminFindById', err);
      const part = readGlobalMap<PartRecord>('__wafarParts').get(id);
      if (!part) return null;
      const cat = readGlobalMap<{ originalFilename: string }>('__wafarCatalogs').get(part.catalogId);
      const sup = part.supplierId ? readGlobalMap<{ name: string }>('__wafarSuppliers').get(part.supplierId) : undefined;
      return toAdminPartDto({ ...part, catalogName: cat?.originalFilename ?? 'كتالوج', supplierName: sup?.name ?? 'غير محدد' });
    }
  }

  async insertManual(input: AdminPartMutationValues): Promise<string> {
    try {
      const db = getDb();
      const rows = await db.insert(parts).values({ ...input, familyPage: 1, rowNumber: 1 }).returning({ id: parts.id });
      const created = rows[0];
      if (!created) throw new Error('Failed to create manual part');
      return created.id;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.adminInsertManual', err);
      const partsMap = (globalThis.__wafarParts ??= new Map<string, PartRecord>());
      const id = crypto.randomUUID();
      const now = new Date();
      partsMap.set(id, {
        ...input,
        id,
        family: PartFamilyKeySchema.catch('engine').parse(input.family),
        familyPage: 1,
        rowNumber: 1,
        createdAt: now,
        updatedAt: now,
      });
      return id;
    }
  }

  async updatePart(id: string, input: Omit<AdminPartMutationValues, 'catalogId'> & { catalogId?: string }): Promise<boolean> {
    try {
      const db = getDb();
      const updated = await db.update(parts).set({ ...input, updatedAt: new Date() }).where(eq(parts.id, id)).returning({ id: parts.id });
      return updated.length > 0;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.adminUpdate', err);
      const partsMap = (globalThis.__wafarParts ??= new Map<string, PartRecord>());
      const current = partsMap.get(id);
      if (!current) return false;
      partsMap.set(id, {
        ...current,
        ...input,
        family: PartFamilyKeySchema.catch('engine').parse(input.family),
        updatedAt: new Date(),
      });
      return true;
    }
  }

  async listIdsByCatalog(catalogId: string): Promise<string[]> {
    try {
      const db = getDb();
      const rows = await db.select({ id: parts.id }).from(parts).where(eq(parts.catalogId, catalogId));
      return rows.map((r) => r.id);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.adminListIdsByCatalog', err);
      const partsMap = readGlobalMap<PartRecord>('__wafarParts');
      return [...partsMap.values()].filter((p) => p.catalogId === catalogId).map((p) => p.id);
    }
  }

  async reassignSupplierForCatalog(catalogId: string, supplierId: string): Promise<void> {
    try {
      const db = getDb();
      await db.update(parts).set({ supplierId, updatedAt: new Date() }).where(eq(parts.catalogId, catalogId));
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.adminReassignSupplier', err);
      const partsMap = readGlobalMap<PartRecord>('__wafarParts');
      const now = new Date();
      for (const [id, part] of partsMap.entries()) {
        if (part.catalogId === catalogId) partsMap.set(id, { ...part, supplierId, updatedAt: now });
      }
    }
  }
}
