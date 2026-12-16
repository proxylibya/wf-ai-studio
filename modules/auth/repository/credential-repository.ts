import { eq } from 'drizzle-orm';
import crypto from 'node:crypto';
import { getDb } from '../../../db/client';
import { credentials } from '../../../db/schema/index';

export interface CredentialRecord {
  id: string;
  userId: string;
  passwordHash: string;
  failedAttempts: number;
  lockedUntil: Date | null;
  mustChangePassword: boolean;
  phoneVerifiedAt: Date | null;
}

export interface InsertCredentialInput {
  userId: string;
  passwordHash: string;
  mustChangePassword?: boolean | undefined;
  phoneVerifiedAt?: Date | null | undefined;
}

declare global {
  var __wafarCredsByUserId: Map<string, CredentialRecord> | undefined;
}

const memoryCredsByUserId = (globalThis.__wafarCredsByUserId ??= new Map<string, CredentialRecord>());

export class CredentialRepository {
  async findByUserId(userId: string): Promise<CredentialRecord | null> {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(credentials)
        .where(eq(credentials.userId, userId))
        .limit(1);
      const row = rows[0];
      return row ? this.toRecord(row) : null;
    } catch {
      return memoryCredsByUserId.get(userId) ?? null;
    }
  }

  async insert(input: InsertCredentialInput): Promise<CredentialRecord> {
    const mustChangePassword = input.mustChangePassword ?? false;
    const phoneVerifiedAt = input.phoneVerifiedAt ?? null;
    try {
      const db = getDb();
      const rows = await db
        .insert(credentials)
        .values({
          userId: input.userId,
          passwordHash: input.passwordHash,
          mustChangePassword,
          phoneVerifiedAt,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('Failed to create credential');
      return this.toRecord(row);
    } catch {
      const rec: CredentialRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        passwordHash: input.passwordHash,
        failedAttempts: 0,
        lockedUntil: null,
        mustChangePassword,
        phoneVerifiedAt,
      };
      memoryCredsByUserId.set(rec.userId, rec);
      return rec;
    }
  }

  async updateLockState(userId: string, attempts: number, lockedUntil: Date | null): Promise<void> {
    try {
      const db = getDb();
      await db
        .update(credentials)
        .set({ failedAttempts: attempts, lockedUntil, updatedAt: new Date() })
        .where(eq(credentials.userId, userId));
    } catch {
      const rec = memoryCredsByUserId.get(userId);
      if (rec) {
        rec.failedAttempts = attempts;
        rec.lockedUntil = lockedUntil;
      }
    }
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    try {
      const db = getDb();
      await db
        .update(credentials)
        .set({
          passwordHash,
          mustChangePassword: false,
          failedAttempts: 0,
          lockedUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(credentials.userId, userId));
    } catch {
      const rec = memoryCredsByUserId.get(userId);
      if (rec) {
        rec.passwordHash = passwordHash;
        rec.mustChangePassword = false;
        rec.failedAttempts = 0;
        rec.lockedUntil = null;
      }
    }
  }

  private toRecord(row: typeof credentials.$inferSelect): CredentialRecord {
    return {
      id: row.id,
      userId: row.userId,
      passwordHash: row.passwordHash,
      failedAttempts: row.failedAttempts,
      lockedUntil: row.lockedUntil,
      mustChangePassword: row.mustChangePassword,
      phoneVerifiedAt: row.phoneVerifiedAt,
    };
  }
}
