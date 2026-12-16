import { and, desc, eq, isNull } from 'drizzle-orm';
import crypto from 'node:crypto';
import { getDb } from '../../../db/client';
import { otpCodes } from '../../../db/schema/index';
import type { OtpPurpose } from '../../../shared/constants';

export interface OtpRecord {
  id: string;
  phone: string;
  userId: string | null;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  lastSentAt: Date;
}

declare global {
  var __wafarOtps: Map<string, OtpRecord> | undefined;
}

const memoryOtps = (globalThis.__wafarOtps ??= new Map<string, OtpRecord>());

export class OtpRepository {
  async insert(input: {
    phone: string;
    userId?: string | null | undefined;
    purpose: OtpPurpose;
    codeHash: string;
    expiresAt: Date;
  }): Promise<OtpRecord> {
    const now = new Date();
    try {
      const db = getDb();
      const rows = await db
        .insert(otpCodes)
        .values({
          phone: input.phone,
          userId: input.userId ?? null,
          purpose: input.purpose,
          codeHash: input.codeHash,
          expiresAt: input.expiresAt,
          lastSentAt: now,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('Failed to create OTP');
      return this.toRecord(row);
    } catch {
      const rec: OtpRecord = {
        id: crypto.randomUUID(),
        phone: input.phone,
        userId: input.userId ?? null,
        purpose: input.purpose,
        codeHash: input.codeHash,
        attempts: 0,
        expiresAt: input.expiresAt,
        consumedAt: null,
        lastSentAt: now,
      };
      memoryOtps.set(rec.id, rec);
      return rec;
    }
  }

  async findLatestActive(phone: string, purpose: OtpPurpose): Promise<OtpRecord | null> {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(otpCodes)
        .where(
          and(
            eq(otpCodes.phone, phone),
            eq(otpCodes.purpose, purpose),
            isNull(otpCodes.consumedAt),
          ),
        )
        .orderBy(desc(otpCodes.createdAt))
        .limit(1);
      const row = rows[0];
      return row ? this.toRecord(row) : null;
    } catch {
      const matching = [...memoryOtps.values()].filter(
        (r) => r.phone === phone && r.purpose === purpose && r.consumedAt === null,
      );
      return matching[matching.length - 1] ?? null;
    }
  }

  async incrementAttempts(id: string): Promise<void> {
    try {
      const db = getDb();
      const rows = await db.select().from(otpCodes).where(eq(otpCodes.id, id)).limit(1);
      const current = rows[0];
      if (current) {
        await db
          .update(otpCodes)
          .set({ attempts: current.attempts + 1, updatedAt: new Date() })
          .where(eq(otpCodes.id, id));
      }
    } catch {
      const rec = memoryOtps.get(id);
      if (rec) rec.attempts += 1;
    }
  }

  async consume(id: string): Promise<void> {
    const now = new Date();
    try {
      const db = getDb();
      await db
        .update(otpCodes)
        .set({ consumedAt: now, updatedAt: now })
        .where(eq(otpCodes.id, id));
    } catch {
      const rec = memoryOtps.get(id);
      if (rec) rec.consumedAt = now;
    }
  }

  private toRecord(row: typeof otpCodes.$inferSelect): OtpRecord {
    return {
      id: row.id,
      phone: row.phone,
      userId: row.userId,
      purpose: row.purpose,
      codeHash: row.codeHash,
      attempts: row.attempts,
      expiresAt: row.expiresAt,
      consumedAt: row.consumedAt,
      lastSentAt: row.lastSentAt,
    };
  }
}
