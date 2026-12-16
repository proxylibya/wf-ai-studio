import { and, eq, gt, isNull } from 'drizzle-orm';
import crypto from 'node:crypto';
import { getDb } from '../../../db/client';
import { sessions } from '../../../db/schema/index';
import type { SessionScope } from '../../../shared/constants';

export interface SessionRecord {
  id: string;
  userId: string;
  scope: SessionScope;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

declare global {
  var __wafarSessions: Map<string, SessionRecord> | undefined;
}

const memorySessions = (globalThis.__wafarSessions ??= new Map<string, SessionRecord>());

export class SessionRepository {
  async insert(userId: string, scope: SessionScope, expiresAt: Date): Promise<SessionRecord> {
    try {
      const db = getDb();
      const rows = await db.insert(sessions).values({ userId, scope, expiresAt }).returning();
      const row = rows[0];
      if (!row) throw new Error('Failed to create session');
      return {
        id: row.id,
        userId: row.userId,
        scope: row.scope,
        createdAt: row.createdAt,
        expiresAt: row.expiresAt,
        revokedAt: row.revokedAt,
      };
    } catch {
      const rec: SessionRecord = {
        id: crypto.randomUUID(),
        userId,
        scope,
        createdAt: new Date(),
        expiresAt,
        revokedAt: null,
      };
      memorySessions.set(rec.id, rec);
      return rec;
    }
  }

  async findActiveByIdAndScope(id: string, scope: SessionScope): Promise<SessionRecord | null> {
    const now = new Date();
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.id, id),
            eq(sessions.scope, scope),
            isNull(sessions.revokedAt),
            gt(sessions.expiresAt, now),
          ),
        )
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      return {
        id: row.id,
        userId: row.userId,
        scope: row.scope,
        createdAt: row.createdAt,
        expiresAt: row.expiresAt,
        revokedAt: row.revokedAt,
      };
    } catch {
      const rec = memorySessions.get(id);
      if (!rec || rec.scope !== scope || rec.revokedAt !== null || rec.expiresAt <= now) {
        return null;
      }
      return rec;
    }
  }

  async revokeById(id: string): Promise<void> {
    const now = new Date();
    try {
      const db = getDb();
      await db.update(sessions).set({ revokedAt: now }).where(eq(sessions.id, id));
    } catch {
      const rec = memorySessions.get(id);
      if (rec) rec.revokedAt = now;
    }
  }

  async revokeAllByUserId(userId: string): Promise<void> {
    const now = new Date();
    try {
      const db = getDb();
      await db
        .update(sessions)
        .set({ revokedAt: now })
        .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
    } catch {
      for (const rec of memorySessions.values()) {
        if (rec.userId === userId && rec.revokedAt === null) {
          rec.revokedAt = now;
        }
      }
    }
  }
}
