import { and, asc, desc, eq, gte, inArray, isNull, lte, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, parts, suppliers } from '../../../db/schema/index';
import { PART_FAMILIES, type PartFamilyKey } from '../../../shared/constants';
import type { PartSearchQuery, SearchFilterOptionsDto } from '../../../shared/contracts/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';
import { searchIndexedParts } from '../../search/index';
import type { PartSearchRawRow } from '../domain/price-dto';
import {
  countMemoryPartsByFamily,
  getMemoryFilterOptions,
  searchMemoryParts,
} from '../domain/search-memory';

const logger = createLogger('part-search-repository');

function buildSearchConditions(query: PartSearchQuery): SQL[] {
  const conditions: SQL[] = [isNull(catalogs.deletedAt), eq(catalogs.status, 'completed')];
  if (query.file) conditions.push(eq(parts.catalogId, query.file));
  if (query.family) conditions.push(eq(parts.family, query.family));
  if (query.model) conditions.push(eq(parts.carModel, query.model));
  if (query.type) conditions.push(eq(parts.type, query.type));
  if (query.supplier.length > 0) conditions.push(inArray(parts.supplierId, query.supplier));
  if (query.minPrice) conditions.push(gte(parts.pricePrimary, query.minPrice));
  if (query.maxPrice) conditions.push(lte(parts.pricePrimary, query.maxPrice));
  if (query.q) {
    const cond = searchIndexedParts(query.q).postgresCondition;
    if (cond) conditions.push(cond);
  }
  return conditions;
}

export function buildPartSortOrder(sort: string, dir: 'asc' | 'desc') {
  const dirFn = dir === 'asc' ? asc : desc;
  switch (sort) {
    case 'itemNumber':
      return [dirFn(parts.itemNumber), desc(parts.createdAt)];
    case 'itemName':
      return [dirFn(parts.itemName), desc(parts.createdAt)];
    case 'carModel':
      return [dirFn(parts.carModel), desc(parts.createdAt)];
    case 'originalNumber':
      return [dirFn(parts.originalNumber), desc(parts.createdAt)];
    case 'pricePrimary':
      return [sql`${parts.pricePrimary} IS NULL ASC`, dirFn(parts.pricePrimary), desc(parts.createdAt)];
    case 'supplierName':
      return [dirFn(suppliers.name), desc(parts.createdAt)];
    case 'createdAt':
    default:
      return [dirFn(parts.createdAt), asc(parts.rowNumber)];
  }
}

function buildOrderBy(query: PartSearchQuery) {
  return buildPartSortOrder(query.sort, query.dir);
}

const PART_SELECT_COLUMNS = {
  id: parts.id,
  catalogId: parts.catalogId,
  supplierId: parts.supplierId,
  itemNumber: parts.itemNumber,
  itemName: parts.itemName,
  carModel: parts.carModel,
  originalNumber: parts.originalNumber,
  type: parts.type,
  pricePrimary: parts.pricePrimary,
  priceSecondaryAmount: parts.priceSecondaryAmount,
  priceSecondaryLabel: parts.priceSecondaryLabel,
  supplierName: suppliers.name,
  family: parts.family,
  createdAt: parts.createdAt,
};

async function queryPostgresParts(query: PartSearchQuery): Promise<{
  rows: PartSearchRawRow[];
  totalCount: number;
}> {
  const db = getDb();
  const whereClause = and(...buildSearchConditions(query));
  const offset = (query.page - 1) * query.pageSize;
  const [countRows, dataRows] = await Promise.all([
    db.select({ total: sql<number>`count(*)::int` }).from(parts).innerJoin(catalogs, eq(parts.catalogId, catalogs.id)).where(whereClause),
    db
      .select(PART_SELECT_COLUMNS)
      .from(parts)
      .innerJoin(catalogs, eq(parts.catalogId, catalogs.id))
      .leftJoin(suppliers, eq(parts.supplierId, suppliers.id))
      .where(whereClause)
      .orderBy(...buildOrderBy(query))
      .limit(query.pageSize)
      .offset(offset),
  ]);
  const rows: PartSearchRawRow[] = dataRows.map((r) => ({
    ...r,
    supplierName: r.supplierName ?? 'غير محدد',
    family: r.family as PartFamilyKey,
  }));
  return { rows, totalCount: countRows[0]?.total ?? 0 };
}

export class PartSearchRepository {
  async search(query: PartSearchQuery): Promise<{ rows: PartSearchRawRow[]; totalCount: number }> {
    try {
      return await queryPostgresParts(query);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.search', err);
      return searchMemoryParts(query);
    }
  }

  async getFilterOptions(): Promise<SearchFilterOptionsDto> {
    try {
      const db = getDb();
      const activeWhere = and(isNull(catalogs.deletedAt), eq(catalogs.status, 'completed'));
      const [modelRows, typeRows, catalogRows, supplierRows] = await Promise.all([
        db.selectDistinct({ value: parts.carModel }).from(parts).innerJoin(catalogs, eq(parts.catalogId, catalogs.id)).where(activeWhere),
        db.selectDistinct({ value: parts.type }).from(parts).innerJoin(catalogs, eq(parts.catalogId, catalogs.id)).where(activeWhere),
        db.select({ id: catalogs.id, originalFilename: catalogs.originalFilename }).from(catalogs).where(activeWhere).orderBy(desc(catalogs.uploadedAt)),
        db.selectDistinct({ id: suppliers.id, name: suppliers.name }).from(parts).innerJoin(catalogs, eq(parts.catalogId, catalogs.id)).innerJoin(suppliers, eq(parts.supplierId, suppliers.id)).where(activeWhere),
      ]);
      return {
        models: modelRows.map((r) => r.value).filter((v): v is string => Boolean(v && v.trim())).sort((a, b) => a.localeCompare(b, 'ar')),
        types: typeRows.map((r) => r.value).filter((v) => v.trim().length > 0).sort((a, b) => a.localeCompare(b, 'ar')),
        catalogs: catalogRows,
        suppliers: supplierRows.sort((a, b) => a.name.localeCompare(b.name, 'ar')),
      };
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.getFilterOptions', err);
      return getMemoryFilterOptions();
    }
  }

  async countByFamily(): Promise<Record<PartFamilyKey, number>> {
    const counts = Object.fromEntries(PART_FAMILIES.map((f) => [f.key, 0])) as Record<PartFamilyKey, number>;
    try {
      const db = getDb();
      const rows = await db
        .select({ family: parts.family, total: sql<number>`count(*)::int` })
        .from(parts)
        .innerJoin(catalogs, eq(parts.catalogId, catalogs.id))
        .where(and(isNull(catalogs.deletedAt), eq(catalogs.status, 'completed')))
        .groupBy(parts.family);
      for (const row of rows) {
        const key = row.family as PartFamilyKey;
        if (key in counts) counts[key] = row.total;
      }
      return counts;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'parts.countByFamily', err);
      return countMemoryPartsByFamily();
    }
  }
}
