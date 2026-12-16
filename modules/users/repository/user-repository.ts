import { and, count, eq, isNull } from 'drizzle-orm';
import crypto from 'node:crypto';
import { getDb } from '../../../db/client';
import { users } from '../../../db/schema/index';
import type { UserRole, UserStatus } from '../../../shared/constants';

export interface CreateUserInput {
  fullName: string;
  phone: string;
  city: string;
  shopName?: string | null | undefined;
  role?: UserRole | undefined;
}

export interface UserAccessRecord {
  id: string;
  fullName: string;
  phone: string;
  city: string;
  shopName: string | null;
  role: UserRole;
  status: UserStatus;
  deletedAt: Date | null;
}

export interface QuotaOverridesRecord {
  monthlyQuotaOverride: number | null;
  activeQuotaOverride: number | null;
}

declare global {
  var __wafarUsersById: Map<string, UserAccessRecord> | undefined;
  var __wafarUsersByPhone: Map<string, UserAccessRecord> | undefined;
}

const memoryUsersById = (globalThis.__wafarUsersById ??= new Map<string, UserAccessRecord>());
const memoryUsersByPhone = (globalThis.__wafarUsersByPhone ??= new Map<string, UserAccessRecord>());

export class UserRepository {
  async findByPhone(phone: string): Promise<UserAccessRecord | null> {
    try {
      const db = getDb();
      const rows = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
      const row = rows[0];
      return row ? this.toRecord(row) : null;
    } catch {
      return memoryUsersByPhone.get(phone) ?? null;
    }
  }

  async findById(id: string): Promise<UserAccessRecord | null> {
    try {
      const db = getDb();
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      const row = rows[0];
      return row ? this.toRecord(row) : null;
    } catch {
      return memoryUsersById.get(id) ?? null;
    }
  }

  async insert(input: CreateUserInput): Promise<UserAccessRecord> {
    const role: UserRole = input.role ?? 'merchant';
    const shopName = input.shopName ?? null;
    try {
      const db = getDb();
      const rows = await db
        .insert(users)
        .values({ fullName: input.fullName, phone: input.phone, city: input.city, shopName, role })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('Failed to create user');
      return this.toRecord(row);
    } catch {
      const rec: UserAccessRecord = {
        id: crypto.randomUUID(),
        fullName: input.fullName,
        phone: input.phone,
        city: input.city,
        shopName,
        role,
        status: 'active',
        deletedAt: null,
      };
      memoryUsersById.set(rec.id, rec);
      memoryUsersByPhone.set(rec.phone, rec);
      return rec;
    }
  }

  async findQuotaOverridesById(id: string): Promise<QuotaOverridesRecord> {
    try {
      const db = getDb();
      const rows = await db
        .select({
          monthlyQuotaOverride: users.monthlyQuotaOverride,
          activeQuotaOverride: users.activeQuotaOverride,
        })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      const row = rows[0];
      return {
        monthlyQuotaOverride: row?.monthlyQuotaOverride ?? null,
        activeQuotaOverride: row?.activeQuotaOverride ?? null,
      };
    } catch {
      return { monthlyQuotaOverride: null, activeQuotaOverride: null };
    }
  }

  async countAll(): Promise<number> {
    try {
      const db = getDb();
      const rows = await db
        .select({ total: count() })
        .from(users)
        .where(and(eq(users.role, 'merchant'), eq(users.status, 'active'), isNull(users.deletedAt)));
      return rows[0]?.total ?? 0;
    } catch {
      let total = 0;
      for (const user of memoryUsersById.values()) {
        if (user.role === 'merchant' && user.status === 'active' && user.deletedAt === null) {
          total += 1;
        }
      }
      return total;
    }
  }

  private toRecord(row: typeof users.$inferSelect): UserAccessRecord {
    return {
      id: row.id,
      fullName: row.fullName,
      phone: row.phone,
      city: row.city,
      shopName: row.shopName,
      role: row.role,
      status: row.status,
      deletedAt: row.deletedAt,
    };
  }
}
