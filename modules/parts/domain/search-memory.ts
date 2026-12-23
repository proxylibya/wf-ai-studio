import type { PartSearchQuery, SearchFilterOptionsDto } from '../../../shared/contracts/index';
import { PART_FAMILIES, type CatalogStatus, type PartFamilyKey } from '../../../shared/constants';
import { searchIndexedParts } from '../../search/index';
import type { CartPartSummary, PartRecord, PartSearchRawRow } from './price-dto';

interface MemoryCatalogStub {
  id: string;
  originalFilename: string;
  status: CatalogStatus;
  deletedAt: Date | null;
}

interface MemorySupplierStub {
  id: string;
  name: string;
}

export function readGlobalMap<T>(key: string): Map<string, T> {
  const val: unknown = Reflect.get(globalThis, key);
  return val instanceof Map ? (val as Map<string, T>) : new Map<string, T>();
}

function getActiveCatalogMap(): Map<string, MemoryCatalogStub> {
  const map = new Map<string, MemoryCatalogStub>();
  const source = readGlobalMap<MemoryCatalogStub>('__wafarCatalogs');
  for (const cat of source.values()) {
    if (cat.deletedAt === null && cat.status === 'completed') {
      map.set(cat.id, cat);
    }
  }
  return map;
}

function getActiveMemoryRows(): PartSearchRawRow[] {
  const partsMap = readGlobalMap<PartRecord>('__wafarParts');
  const suppliersMap = readGlobalMap<MemorySupplierStub>('__wafarSuppliers');
  const activeCatalogs = getActiveCatalogMap();
  const rows: PartSearchRawRow[] = [];
  for (const part of partsMap.values()) {
    if (!activeCatalogs.has(part.catalogId)) continue;
    rows.push({
      ...part,
      supplierName: part.supplierId ? (suppliersMap.get(part.supplierId)?.name ?? 'غير محدد') : 'غير محدد',
    });
  }
  return rows;
}

function matchesQueryFilters(row: PartSearchRawRow, query: PartSearchQuery): boolean {
  if (query.file && row.catalogId !== query.file) return false;
  if (query.family && row.family !== query.family) return false;
  if (query.model && row.carModel !== query.model) return false;
  if (query.type && row.type !== query.type) return false;
  if (query.supplier.length > 0 && (!row.supplierId || !query.supplier.includes(row.supplierId))) return false;
  if (query.minPrice || query.maxPrice) {
    if (row.pricePrimary === null) return false;
    const price = Number(row.pricePrimary);
    if (query.minPrice && price < Number(query.minPrice)) return false;
    if (query.maxPrice && price > Number(query.maxPrice)) return false;
  }
  if (query.q) {
    const matcher = searchIndexedParts(query.q);
    const combined = `${row.itemNumber} ${row.itemName} ${row.originalNumber} ${row.carModel ?? ''} ${row.type}`;
    if (!matcher.matchesText(combined)) return false;
  }
  return true;
}

function compareRows(a: PartSearchRawRow, b: PartSearchRawRow, query: PartSearchQuery): number {
  const factor = query.dir === 'asc' ? 1 : -1;
  switch (query.sort) {
    case 'createdAt':
      return (a.createdAt.getTime() - b.createdAt.getTime()) * factor;
    case 'pricePrimary': {
      if (a.pricePrimary === null && b.pricePrimary === null) return 0;
      if (a.pricePrimary === null) return 1;
      if (b.pricePrimary === null) return -1;
      return (Number(a.pricePrimary) - Number(b.pricePrimary)) * factor;
    }
    case 'carModel':
      return (a.carModel ?? '').localeCompare(b.carModel ?? '', 'ar') * factor;
    case 'itemNumber':
    case 'itemName':
    case 'originalNumber':
    case 'supplierName':
      return a[query.sort].localeCompare(b[query.sort], 'ar') * factor;
  }
}

export function searchMemoryParts(query: PartSearchQuery): {
  rows: PartSearchRawRow[];
  totalCount: number;
} {
  const matched = getActiveMemoryRows()
    .filter((row) => matchesQueryFilters(row, query))
    .sort((a, b) => compareRows(a, b, query));
  const offset = (query.page - 1) * query.pageSize;
  return {
    rows: matched.slice(offset, offset + query.pageSize),
    totalCount: matched.length,
  };
}

export function getMemoryFilterOptions(): SearchFilterOptionsDto {
  const rows = getActiveMemoryRows();
  const activeCatalogs = getActiveCatalogMap();
  const modelSet = new Set<string>();
  const typeSet = new Set<string>();
  const supplierMap = new Map<string, string>();
  for (const row of rows) {
    if (row.carModel) modelSet.add(row.carModel);
    if (row.type) typeSet.add(row.type);
    if (row.supplierId) supplierMap.set(row.supplierId, row.supplierName);
  }
  return {
    models: [...modelSet].sort((a, b) => a.localeCompare(b, 'ar')),
    types: [...typeSet].sort((a, b) => a.localeCompare(b, 'ar')),
    catalogs: [...activeCatalogs.values()].map((c) => ({ id: c.id, originalFilename: c.originalFilename })),
    suppliers: [...supplierMap.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'ar')),
  };
}

export function countMemoryPartsByFamily(): Record<PartFamilyKey, number> {
  const counts = Object.fromEntries(PART_FAMILIES.map((f) => [f.key, 0])) as Record<PartFamilyKey, number>;
  for (const row of getActiveMemoryRows()) {
    counts[row.family] = (counts[row.family] ?? 0) + 1;
  }
  return counts;
}

export function countActiveMemoryParts(): number {
  return getActiveMemoryRows().length;
}

export function findActiveMemoryPartsByIds(partIds: string[]): CartPartSummary[] {
  if (partIds.length === 0) return [];
  const wanted = new Set(partIds);
  const partsMap = readGlobalMap<PartRecord>('__wafarParts');
  const activeCatalogs = getActiveCatalogMap();
  const summaries: CartPartSummary[] = [];
  for (const part of partsMap.values()) {
    if (!wanted.has(part.id) || !activeCatalogs.has(part.catalogId)) continue;
    summaries.push({
      id: part.id,
      catalogId: part.catalogId,
      supplierId: part.supplierId,
      itemNumber: part.itemNumber,
      itemName: part.itemName,
      carModel: part.carModel,
      originalNumber: part.originalNumber,
      type: part.type,
      family: part.family,
      createdAt: part.createdAt,
    });
  }
  return summaries;
}
