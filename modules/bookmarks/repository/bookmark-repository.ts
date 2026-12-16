import crypto from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { bookmarks, parts } from '../../../db/schema/index';

export interface BookmarkRecord {
  id: string;
  userId: string;
  partId: string;
  createdAt: Date;
}

declare global {
  var __wafarBookmarks: Map<string, BookmarkRecord> | undefined;
}

const memoryBookmarks = (globalThis.__wafarBookmarks ??= new Map<string, BookmarkRecord>());

function makeMemKey(userId: string, partId: string): string {
  return `${userId}:${partId}`;
}

function listMemoryByUser(userId: string): BookmarkRecord[] {
  return [...memoryBookmarks.values()]
    .filter((item) => item.userId === userId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

function insertMemoryWithinLimit(
  userId: string,
  partId: string,
  maxLimit: number,
): 'added' | 'exists' | 'full' {
  const key = makeMemKey(userId, partId);
  if (memoryBookmarks.has(key)) return 'exists';
  if (listMemoryByUser(userId).length >= maxLimit) return 'full';
  memoryBookmarks.set(key, { id: crypto.randomUUID(), userId, partId, createdAt: new Date() });
  return 'added';
}

function deleteMemoryByPartIds(partIds: Set<string>): number {
  let removed = 0;
  for (const [key, item] of memoryBookmarks.entries()) {
    if (partIds.has(item.partId)) {
      memoryBookmarks.delete(key);
      removed += 1;
    }
  }
  return removed;
}

function readMemoryPartIdsForCatalog(catalogId: string): Set<string> {
  const rawParts = Reflect.get(globalThis, '__wafarParts');
  const partIds = new Set<string>();
  if (!(rawParts instanceof Map)) return partIds;
  for (const row of rawParts.values()) {
    if (row && typeof row === 'object' && Reflect.get(row, 'catalogId') === catalogId) {
      const id = Reflect.get(row, 'id');
      if (typeof id === 'string') partIds.add(id);
    }
  }
  return partIds;
}

export class BookmarkRepository {
  async listByUser(userId: string): Promise<BookmarkRecord[]> {
    try {
      const db = getDb();
      return await db
        .select()
        .from(bookmarks)
        .where(eq(bookmarks.userId, userId))
        .orderBy(desc(bookmarks.createdAt));
    } catch {
      return listMemoryByUser(userId);
    }
  }

  async insertWithinLimit(
    userId: string,
    partId: string,
    maxLimit: number,
  ): Promise<'added' | 'exists' | 'full'> {
    try {
      const db = getDb();
      return await db.transaction(async (tx) => {
        const existing = await tx
          .select({ id: bookmarks.id })
          .from(bookmarks)
          .where(and(eq(bookmarks.userId, userId), eq(bookmarks.partId, partId)))
          .limit(1);
        if (existing.length > 0) return 'exists';
        const counted = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(bookmarks)
          .where(eq(bookmarks.userId, userId));
        if ((counted[0]?.total ?? 0) >= maxLimit) return 'full';
        await tx
          .insert(bookmarks)
          .values({ userId, partId })
          .onConflictDoNothing({ target: [bookmarks.userId, bookmarks.partId] });
        return 'added';
      });
    } catch {
      return insertMemoryWithinLimit(userId, partId, maxLimit);
    }
  }

  async deleteByUserAndPart(userId: string, partId: string): Promise<boolean> {
    try {
      const db = getDb();
      const deleted = await db
        .delete(bookmarks)
        .where(and(eq(bookmarks.userId, userId), eq(bookmarks.partId, partId)))
        .returning({ id: bookmarks.id });
      return deleted.length > 0;
    } catch {
      return memoryBookmarks.delete(makeMemKey(userId, partId));
    }
  }

  async deleteByUser(userId: string): Promise<number> {
    try {
      const db = getDb();
      const deleted = await db.delete(bookmarks).where(eq(bookmarks.userId, userId)).returning({ id: bookmarks.id });
      return deleted.length;
    } catch {
      let removed = 0;
      for (const [key, item] of memoryBookmarks.entries()) {
        if (item.userId === userId) {
          memoryBookmarks.delete(key);
          removed += 1;
        }
      }
      return removed;
    }
  }

  async deleteByPartIds(partIds: string[]): Promise<number> {
    const unique = [...new Set(partIds.filter((id) => id.length > 0))];
    if (unique.length === 0) return 0;
    try {
      const db = getDb();
      const deleted = await db.delete(bookmarks).where(inArray(bookmarks.partId, unique)).returning({ id: bookmarks.id });
      return deleted.length;
    } catch {
      return deleteMemoryByPartIds(new Set(unique));
    }
  }

  async deleteByCatalogId(catalogId: string): Promise<number> {
    try {
      const db = getDb();
      const partRows = await db.select({ id: parts.id }).from(parts).where(eq(parts.catalogId, catalogId));
      const ids = partRows.map((p) => p.id);
      if (ids.length === 0) return 0;
      const deleted = await db.delete(bookmarks).where(inArray(bookmarks.partId, ids)).returning({ id: bookmarks.id });
      return deleted.length;
    } catch {
      return deleteMemoryByPartIds(readMemoryPartIdsForCatalog(catalogId));
    }
  }
}
