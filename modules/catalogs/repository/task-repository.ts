import { and, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { catalogs, processingTasks } from '../../../db/schema/index';
import {
  claimMemoryPendingTask,
  completeMemoryStubTask,
  failMemoryTask,
  hasMemoryActiveTask,
  scheduleMemoryRetry,
  type ProcessingTaskRecord,
} from './catalog-memory-store';

export class ProcessingTaskRepository {
  async hasActiveTask(catalogId: string): Promise<boolean> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: count() })
        .from(processingTasks)
        .where(
          and(
            eq(processingTasks.catalogId, catalogId),
            inArray(processingTasks.status, ['pending', 'running']),
          ),
        );
      return (rows[0]?.total ?? 0) > 0;
    } catch {
      return hasMemoryActiveTask(catalogId);
    }
  }

  async scheduleRetry(id: string, userId: string): Promise<ProcessingTaskRecord | null> {
    const now = new Date();
    try {
      const db = getDb();
      return await db.transaction(async (tx) => {
        const updatedCats = await tx
          .update(catalogs)
          .set({ status: 'uploaded', processingError: null, updatedAt: now })
          .where(
            and(
              eq(catalogs.id, id),
              eq(catalogs.userId, userId),
              eq(catalogs.status, 'failed'),
              isNull(catalogs.deletedAt),
            ),
          )
          .returning();
        if (!updatedCats[0]) return null;
        const taskRows = await tx
          .insert(processingTasks)
          .values({ catalogId: id, status: 'pending' })
          .returning();
        return taskRows[0] ?? null;
      });
    } catch {
      return scheduleMemoryRetry(id, userId);
    }
  }

  async claimNextPendingTask(): Promise<ProcessingTaskRecord | null> {
    try {
      const db = getDb();
      return await db.transaction(async (tx) => {
        const res = await tx.execute<{
          id: string;
          catalog_id: string;
          status: ProcessingTaskRecord['status'];
          created_at: Date;
          updated_at: Date;
        }>(sql`
          SELECT id, catalog_id, status, created_at, updated_at
          FROM processing_tasks
          WHERE status = 'pending'
          ORDER BY created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 1
        `);
        const row = res.rows[0];
        if (!row) return null;
        const updated = await tx
          .update(processingTasks)
          .set({ status: 'running', updatedAt: new Date() })
          .where(eq(processingTasks.id, row.id))
          .returning();
        return updated[0] ?? null;
      });
    } catch {
      return claimMemoryPendingTask();
    }
  }

  async completeStubTask(taskId: string, catalogId: string): Promise<void> {
    const now = new Date();
    try {
      const db = getDb();
      await db.transaction(async (tx) => {
        await tx
          .update(processingTasks)
          .set({ status: 'succeeded', updatedAt: now })
          .where(eq(processingTasks.id, taskId));
        await tx
          .update(catalogs)
          .set({ status: 'processing', updatedAt: now })
          .where(and(eq(catalogs.id, catalogId), isNull(catalogs.deletedAt)));
      });
    } catch {
      completeMemoryStubTask(taskId, catalogId);
    }
  }

  async markTaskFailed(taskId: string, catalogId: string, errorMessage: string): Promise<void> {
    const now = new Date();
    try {
      const db = getDb();
      await db.transaction(async (tx) => {
        await tx
          .update(processingTasks)
          .set({ status: 'failed', updatedAt: now })
          .where(eq(processingTasks.id, taskId));
        await tx
          .update(catalogs)
          .set({ status: 'failed', processingError: errorMessage, updatedAt: now })
          .where(and(eq(catalogs.id, catalogId), isNull(catalogs.deletedAt)));
      });
    } catch {
      failMemoryTask(taskId, catalogId, errorMessage);
    }
  }
}
