import { sql } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { searchStats } from '../../../db/schema/index';
import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { createLogger } from '../../../shared/logger';

const logger = createLogger('search-stat-repository');

declare global {
  var __wafarSearchStats: Map<string, number> | undefined;
}

const memorySearchStats = (globalThis.__wafarSearchStats ??= new Map<string, number>());

export class SearchStatRepository {
  async incrementDay(dayIso: string): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .insert(searchStats)
        .values({ day: dayIso, count: 1 })
        .onConflictDoUpdate({
          target: searchStats.day,
          set: {
            count: sql`${searchStats.count} + 1`,
            updatedAt: new Date(),
          },
        })
        .returning({ count: searchStats.count });
      return rows[0]?.count ?? 1;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'searchStats.incrementDay', err);
      const next = (memorySearchStats.get(dayIso) ?? 0) + 1;
      memorySearchStats.set(dayIso, next);
      return next;
    }
  }

  async sumAll(): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: sql<number>`coalesce(sum(${searchStats.count}), 0)::int` })
        .from(searchStats);
      return rows[0]?.total ?? 0;
    } catch (err: unknown) {
      handleRepositoryFallback(logger, 'searchStats.sumAll', err);
      let total = 0;
      for (const value of memorySearchStats.values()) total += value;
      return total;
    }
  }
}
