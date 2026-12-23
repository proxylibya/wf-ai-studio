import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, parts, suppliers } from '../../../db/schema/index';
import type { AdminListQuery } from '../../../shared/contracts/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';
import {
  linkMemorySupplierSignals,
  listMemoryAdminSuppliers,
  matchMemorySupplierBySignals,
  memorySuppliers,
  mergeMemorySuppliers,
  sortAndPaginateSuppliers,
  upsertMemorySupplier,
  type AdminSupplierRow,
  type SupplierRecord,
} from './supplier-memory-store';

export type { AdminSupplierRow, SupplierRecord };

const logger = createLogger('supplier-repository');

function toSupplierRecord(row: typeof suppliers.$inferSelect): SupplierRecord {
  return {
    id: row.id,
    name: row.name,
    mergedIntoId: row.mergedIntoId,
    headerFingerprints: row.headerFingerprints ?? [],
    phones: row.phones ?? [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class SupplierRepository {
  async findOrCreateByName(normalizedName: string): Promise<SupplierRecord> {
    try {
      const db = getDb();
      const existing = await db
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.name, normalizedName), isNull(suppliers.mergedIntoId)))
        .limit(1);
      if (existing[0]) return toSupplierRecord(existing[0]);
      const inserted = await db.insert(suppliers).values({ name: normalizedName }).returning();
      if (!inserted[0]) throw new Error('Failed to insert supplier');
      return toSupplierRecord(inserted[0]);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.findOrCreateByName', err);
      return upsertMemorySupplier(normalizedName);
    }
  }

  async findByIdentitySignals(input: {
    headerFingerprint?: string | null | undefined;
    headerPhones?: string[] | undefined;
  }): Promise<{ supplier: SupplierRecord; source: 'header-fingerprint' | 'phone-match' } | null> {
    try {
      const db = getDb();
      const active = (await db.select().from(suppliers).where(isNull(suppliers.mergedIntoId))).map(toSupplierRecord);
      if (input.headerFingerprint) {
        const fpMatch = active.find((s) => s.headerFingerprints.includes(input.headerFingerprint ?? ''));
        if (fpMatch) return { supplier: fpMatch, source: 'header-fingerprint' };
      }
      const phones = (input.headerPhones ?? []).filter((p) => p.length >= 9);
      if (phones.length > 0) {
        const matches = active.filter((s) => s.phones.some((sp) => phones.includes(sp)));
        if (matches.length === 1 && matches[0]) return { supplier: matches[0], source: 'phone-match' };
      }
      return null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.findByIdentitySignals', err);
      return matchMemorySupplierBySignals(input);
    }
  }

  async linkIdentitySignals(
    supplierId: string,
    input: { headerFingerprint?: string | null | undefined; headerPhones?: string[] | undefined },
  ): Promise<SupplierRecord | null> {
    try {
      const db = getDb();
      const [row] = await db.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1);
      if (!row || row.mergedIntoId !== null) return null;
      const fps = [...new Set([...(row.headerFingerprints ?? []), ...(input.headerFingerprint ? [input.headerFingerprint] : [])])];
      const phones = [...new Set([...(row.phones ?? []), ...(input.headerPhones ?? []).filter((p) => p.trim().length >= 9)])];
      const updated = await db
        .update(suppliers)
        .set({ headerFingerprints: fps, phones, updatedAt: new Date() })
        .where(eq(suppliers.id, supplierId))
        .returning();
      return updated[0] ? toSupplierRecord(updated[0]) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.linkIdentitySignals', err);
      return linkMemorySupplierSignals(supplierId, input);
    }
  }

  async findNamesByIds(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id) => id.length > 0))];
    const map = new Map<string, string>();
    if (unique.length === 0) return map;
    try {
      const db = getDb();
      const rows = await db
        .select({ id: suppliers.id, name: suppliers.name })
        .from(suppliers)
        .where(inArray(suppliers.id, unique));
      for (const row of rows) map.set(row.id, row.name);
      return map;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.findNamesByIds', err);
      for (const id of unique) {
        const mem = memorySuppliers.get(id);
        if (mem) map.set(id, mem.name);
      }
      return map;
    }
  }

  async countActive(): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(suppliers)
        .where(isNull(suppliers.mergedIntoId));
      return Number(rows[0]?.total ?? 0);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.countActive', err);
      let total = 0;
      for (const s of memorySuppliers.values()) {
        if (s.mergedIntoId === null) total += 1;
      }
      return total;
    }
  }

  async listActiveOptions(): Promise<Array<{ id: string; name: string }>> {
    try {
      const db = getDb();
      return await db
        .select({ id: suppliers.id, name: suppliers.name })
        .from(suppliers)
        .where(isNull(suppliers.mergedIntoId))
        .orderBy(suppliers.name);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.listActiveOptions', err);
      return [...memorySuppliers.values()]
        .filter((s) => s.mergedIntoId === null)
        .map((s) => ({ id: s.id, name: s.name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }
  }

  async listAdmin(query: AdminListQuery): Promise<{ items: AdminSupplierRow[]; totalCount: number }> {
    try {
      const db = getDb();
      const all = await db.select().from(suppliers).orderBy(desc(suppliers.createdAt));
      const catCounts = await db
        .select({ supplierId: catalogs.supplierId, total: sql<number>`count(*)::int` })
        .from(catalogs)
        .where(isNull(catalogs.deletedAt))
        .groupBy(catalogs.supplierId);
      const partCounts = await db
        .select({ supplierId: parts.supplierId, total: sql<number>`count(*)::int` })
        .from(parts)
        .groupBy(parts.supplierId);
      const catMap = new Map(catCounts.map((c) => [c.supplierId ?? '', c.total]));
      const partMap = new Map(partCounts.map((p) => [p.supplierId, p.total]));
      const q = query.q.trim().toLowerCase();
      const filtered: AdminSupplierRow[] = all
        .filter((s) => !q || s.name.toLowerCase().includes(q))
        .map((s) => ({
          ...toSupplierRecord(s),
          catalogsCount: catMap.get(s.id) ?? 0,
          partsCount: partMap.get(s.id) ?? 0,
        }));
      return sortAndPaginateSuppliers(filtered, query);
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.listAdmin', err);
      return listMemoryAdminSuppliers(query);
    }
  }

  async findById(id: string): Promise<SupplierRecord | null> {
    try {
      const db = getDb();
      const rows = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
      return rows[0] ? toSupplierRecord(rows[0]) : null;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.findById', err);
      return memorySuppliers.get(id) ?? null;
    }
  }

  async mergeSuppliers(sourceId: string, targetId: string): Promise<boolean> {
    const now = new Date();
    try {
      const db = getDb();
      return await db.transaction(async (tx) => {
        const [src] = await tx.select().from(suppliers).where(eq(suppliers.id, sourceId)).limit(1);
        const [dst] = await tx.select().from(suppliers).where(eq(suppliers.id, targetId)).limit(1);
        if (!src || !dst || src.mergedIntoId !== null || dst.mergedIntoId !== null) return false;
        const mergedFps = [...new Set([...(dst.headerFingerprints ?? []), ...(src.headerFingerprints ?? [])])];
        const mergedPhones = [...new Set([...(dst.phones ?? []), ...(src.phones ?? [])])];
        await tx
          .update(suppliers)
          .set({ headerFingerprints: mergedFps, phones: mergedPhones, updatedAt: now })
          .where(eq(suppliers.id, targetId));
        await tx
          .update(suppliers)
          .set({ mergedIntoId: targetId, updatedAt: now })
          .where(eq(suppliers.id, sourceId));
        await tx
          .update(catalogs)
          .set({ supplierId: targetId, updatedAt: now })
          .where(eq(catalogs.supplierId, sourceId));
        await tx
          .update(parts)
          .set({ supplierId: targetId, updatedAt: now })
          .where(eq(parts.supplierId, sourceId));
        return true;
      });
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'suppliers.mergeSuppliers', err);
      return mergeMemorySuppliers(sourceId, targetId);
    }
  }
}
