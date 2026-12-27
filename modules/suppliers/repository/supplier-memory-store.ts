import crypto from 'node:crypto';
import type { AdminListQuery } from '../../../shared/contracts/index';

export interface SupplierRecord {
  id: string;
  name: string;
  mergedIntoId: string | null;
  headerFingerprints: string[];
  phones: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminSupplierRow extends SupplierRecord {
  catalogsCount: number;
  partsCount: number;
}

interface MemoryCatalogRef {
  id: string;
  supplierId: string | null;
  deletedAt: Date | null;
}

interface MemoryPartRef {
  id: string;
  catalogId: string;
  supplierId: string;
}

declare global {
  var __wafarSuppliers: Map<string, SupplierRecord> | undefined;
}

export const memorySuppliers = (globalThis.__wafarSuppliers ??= new Map<string, SupplierRecord>());

function readGlobalMap<T>(key: string): Map<string, T> {
  const val: unknown = Reflect.get(globalThis, key);
  return val instanceof Map ? (val as Map<string, T>) : new Map<string, T>();
}

export function upsertMemorySupplier(name: string): SupplierRecord {
  for (const row of memorySuppliers.values()) {
    if (row.name === name && row.mergedIntoId === null) return row;
  }
  const now = new Date();
  const created: SupplierRecord = {
    id: crypto.randomUUID(),
    name,
    mergedIntoId: null,
    headerFingerprints: [],
    phones: [],
    createdAt: now,
    updatedAt: now,
  };
  memorySuppliers.set(created.id, created);
  return created;
}

export function pickSupplierBySignals(
  active: SupplierRecord[],
  input: { headerFingerprint?: string | null | undefined; headerPhones?: string[] | undefined },
): { supplier: SupplierRecord; source: 'header-fingerprint' | 'phone-match' } | null {
  if (input.headerFingerprint) {
    const fpMatch = active.find((s) => s.headerFingerprints.includes(input.headerFingerprint ?? ''));
    if (fpMatch) return { supplier: fpMatch, source: 'header-fingerprint' };
  }
  const phones = (input.headerPhones ?? []).filter((p) => p.length >= 9);
  if (phones.length > 0) {
    const phoneMatches = active.filter((s) => s.phones.some((sp) => phones.includes(sp)));
    if (phoneMatches.length === 1 && phoneMatches[0]) {
      return { supplier: phoneMatches[0], source: 'phone-match' };
    }
  }
  return null;
}

export function matchMemorySupplierBySignals(input: {
  headerFingerprint?: string | null | undefined;
  headerPhones?: string[] | undefined;
}): { supplier: SupplierRecord; source: 'header-fingerprint' | 'phone-match' } | null {
  const active = [...memorySuppliers.values()].filter((s) => s.mergedIntoId === null);
  return pickSupplierBySignals(active, input);
}

export function linkMemorySupplierSignals(
  supplierId: string,
  input: { headerFingerprint?: string | null | undefined; headerPhones?: string[] | undefined },
): SupplierRecord | null {
  const row = memorySuppliers.get(supplierId);
  if (!row || row.mergedIntoId !== null) return null;
  const nextFps = new Set(row.headerFingerprints);
  if (input.headerFingerprint) nextFps.add(input.headerFingerprint);
  const nextPhones = new Set(row.phones);
  for (const phone of input.headerPhones ?? []) {
    if (phone.trim().length >= 9) nextPhones.add(phone.trim());
  }
  const updated: SupplierRecord = {
    ...row,
    headerFingerprints: [...nextFps],
    phones: [...nextPhones],
    updatedAt: new Date(),
  };
  memorySuppliers.set(supplierId, updated);
  return updated;
}

export function sortAndPaginateSuppliers(
  rows: AdminSupplierRow[],
  query: AdminListQuery,
): { items: AdminSupplierRow[]; totalCount: number } {
  const factor = query.dir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    if (query.sort === 'name') return a.name.localeCompare(b.name, 'ar') * factor;
    if (query.sort === 'catalogsCount') return (a.catalogsCount - b.catalogsCount) * factor;
    if (query.sort === 'partsCount') return (a.partsCount - b.partsCount) * factor;
    return (a.createdAt.getTime() - b.createdAt.getTime()) * factor;
  });
  const offset = (query.page - 1) * query.pageSize;
  return { items: rows.slice(offset, offset + query.pageSize), totalCount: rows.length };
}

export function listMemoryAdminSuppliers(query: AdminListQuery): {
  items: AdminSupplierRow[];
  totalCount: number;
} {
  const catalogMap = readGlobalMap<MemoryCatalogRef>('__wafarCatalogs');
  const partMap = readGlobalMap<MemoryPartRef>('__wafarParts');
  const catCounts = new Map<string, number>();
  const partCounts = new Map<string, number>();
  for (const cat of catalogMap.values()) {
    if (cat.deletedAt === null && cat.supplierId) {
      catCounts.set(cat.supplierId, (catCounts.get(cat.supplierId) ?? 0) + 1);
    }
  }
  for (const part of partMap.values()) {
    partCounts.set(part.supplierId, (partCounts.get(part.supplierId) ?? 0) + 1);
  }
  const q = query.q.trim().toLowerCase();
  const rows: AdminSupplierRow[] = [...memorySuppliers.values()]
    .filter((s) => !q || s.name.toLowerCase().includes(q))
    .map((s) => ({
      ...s,
      catalogsCount: catCounts.get(s.id) ?? 0,
      partsCount: partCounts.get(s.id) ?? 0,
    }));
  return sortAndPaginateSuppliers(rows, query);
}

export function mergeMemorySuppliers(sourceId: string, targetId: string): boolean {
  const source = memorySuppliers.get(sourceId);
  const target = memorySuppliers.get(targetId);
  if (!source || !target || source.mergedIntoId !== null || target.mergedIntoId !== null) {
    return false;
  }
  const now = new Date();
  memorySuppliers.set(targetId, {
    ...target,
    headerFingerprints: [...new Set([...target.headerFingerprints, ...source.headerFingerprints])],
    phones: [...new Set([...target.phones, ...source.phones])],
    updatedAt: now,
  });
  memorySuppliers.set(sourceId, { ...source, mergedIntoId: targetId, updatedAt: now });
  const catalogMap = readGlobalMap<MemoryCatalogRef>('__wafarCatalogs');
  for (const [id, cat] of catalogMap.entries()) {
    if (cat.supplierId === sourceId) catalogMap.set(id, { ...cat, supplierId: targetId });
  }
  const partMap = readGlobalMap<MemoryPartRef>('__wafarParts');
  for (const [id, part] of partMap.entries()) {
    if (part.supplierId === sourceId) partMap.set(id, { ...part, supplierId: targetId });
  }
  return true;
}
