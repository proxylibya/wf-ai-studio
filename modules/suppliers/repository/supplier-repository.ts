import crypto from 'node:crypto';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { suppliers } from '../../../db/schema/index';

export interface SupplierRecord {
  id: string;
  name: string;
  mergedIntoId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  var __wafarSuppliers: Map<string, SupplierRecord> | undefined;
}

const memorySuppliers = (globalThis.__wafarSuppliers ??= new Map<string, SupplierRecord>());

function upsertMemorySupplier(name: string): SupplierRecord {
  for (const row of memorySuppliers.values()) {
    if (row.name === name && row.mergedIntoId === null) return row;
  }
  const now = new Date();
  const created: SupplierRecord = {
    id: crypto.randomUUID(),
    name,
    mergedIntoId: null,
    createdAt: now,
    updatedAt: now,
  };
  memorySuppliers.set(created.id, created);
  return created;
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
      if (existing[0]) return existing[0];
      const inserted = await db.insert(suppliers).values({ name: normalizedName }).returning();
      if (!inserted[0]) throw new Error('Failed to insert supplier');
      return inserted[0];
    } catch {
      return upsertMemorySupplier(normalizedName);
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
    } catch {
      for (const id of unique) {
        const mem = memorySuppliers.get(id);
        if (mem) map.set(id, mem.name);
      }
      return map;
    }
  }
}
