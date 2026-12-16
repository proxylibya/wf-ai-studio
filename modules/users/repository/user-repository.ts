import { and, asc, count, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { users } from '../../../db/schema/index';
import type { UserStatus } from '../../../shared/constants';
import type { AdminListQuery } from '../../../shared/contracts/index';
import {
  findMemoryAdminById,
  findMemoryAdminByPhone,
  insertMemoryUser,
  listMemoryAdminUsers,
  memoryUsersById,
  updateMemoryUserRecord,
  type AdminUserRecord,
  type AdminUserUpdatePatch,
  type CreateUserInput,
  type UpdateUserProfileInput,
  type UserAccessRecord,
} from './user-memory-store';

export type {
  AdminUserRecord,
  AdminUserUpdatePatch,
  CreateUserInput,
  UpdateUserProfileInput,
  UserAccessRecord,
};

export interface QuotaOverridesRecord {
  monthlyQuotaOverride: number | null;
  activeQuotaOverride: number | null;
}

function toAdminRecord(row: typeof users.$inferSelect): AdminUserRecord {
  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone,
    city: row.city,
    shopName: row.shopName,
    role: row.role,
    status: row.status,
    deletedAt: row.deletedAt,
    monthlyQuotaOverride: row.monthlyQuotaOverride,
    activeQuotaOverride: row.activeQuotaOverride,
    createdAt: row.createdAt,
  };
}

function resolveUserSortColumn(sort: string) {
  switch (sort) {
    case 'fullName':
      return users.fullName;
    case 'phone':
      return users.phone;
    case 'city':
      return users.city;
    case 'status':
      return users.status;
    default:
      return users.createdAt;
  }
}

export class UserRepository {
  async findByPhone(phone: string): Promise<UserAccessRecord | null> {
    try {
      const db = getDb();
      const rows = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
      return rows[0] ? toAdminRecord(rows[0]) : null;
    } catch {
      return findMemoryAdminByPhone(phone);
    }
  }

  async findById(id: string): Promise<UserAccessRecord | null> {
    return this.findAdminById(id);
  }

  async findAdminById(id: string): Promise<AdminUserRecord | null> {
    try {
      const db = getDb();
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return rows[0] ? toAdminRecord(rows[0]) : null;
    } catch {
      return findMemoryAdminById(id);
    }
  }

  async insert(input: CreateUserInput): Promise<UserAccessRecord> {
    const role = input.role ?? 'merchant';
    const shopName = input.shopName ?? null;
    try {
      const db = getDb();
      const rows = await db
        .insert(users)
        .values({ fullName: input.fullName, phone: input.phone, city: input.city, shopName, role })
        .returning();
      if (!rows[0]) throw new Error('Failed to create user');
      return toAdminRecord(rows[0]);
    } catch {
      return insertMemoryUser(input);
    }
  }

  async updateProfile(id: string, input: UpdateUserProfileInput): Promise<UserAccessRecord | null> {
    const now = new Date();
    try {
      const db = getDb();
      const rows = await db
        .update(users)
        .set({ fullName: input.fullName, city: input.city, shopName: input.shopName, updatedAt: now })
        .where(and(eq(users.id, id), isNull(users.deletedAt)))
        .returning();
      return rows[0] ? toAdminRecord(rows[0]) : null;
    } catch {
      return updateMemoryUserRecord(id, (prev) =>
        prev.deletedAt ? prev : { ...prev, fullName: input.fullName, city: input.city, shopName: input.shopName },
      );
    }
  }

  async listAdmin(query: AdminListQuery): Promise<{ items: AdminUserRecord[]; totalCount: number }> {
    try {
      const db = getDb();
      const q = query.q.trim();
      const whereClause = q
        ? or(
            ilike(users.fullName, `%${q}%`),
            ilike(users.phone, `%${q}%`),
            ilike(users.city, `%${q}%`),
            ilike(users.shopName, `%${q}%`),
          )
        : undefined;
      const sortCol = resolveUserSortColumn(query.sort);
      const orderExpr = query.dir === 'asc' ? asc(sortCol) : desc(sortCol);
      const [countRows, itemRows] = await Promise.all([
        db.select({ total: count() }).from(users).where(whereClause),
        db
          .select()
          .from(users)
          .where(whereClause)
          .orderBy(orderExpr)
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
      ]);
      return { items: itemRows.map(toAdminRecord), totalCount: countRows[0]?.total ?? 0 };
    } catch {
      return listMemoryAdminUsers(query);
    }
  }

  async updateAdmin(id: string, patch: AdminUserUpdatePatch): Promise<AdminUserRecord | null> {
    const now = new Date();
    try {
      const db = getDb();
      const rows = await db
        .update(users)
        .set({ ...patch, updatedAt: now })
        .where(eq(users.id, id))
        .returning();
      return rows[0] ? toAdminRecord(rows[0]) : null;
    } catch {
      return updateMemoryUserRecord(id, (prev) => ({
        ...prev,
        ...(patch.fullName !== undefined ? { fullName: patch.fullName } : {}),
        ...(patch.city !== undefined ? { city: patch.city } : {}),
        ...(patch.shopName !== undefined ? { shopName: patch.shopName } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.monthlyQuotaOverride !== undefined
          ? { monthlyQuotaOverride: patch.monthlyQuotaOverride }
          : {}),
        ...(patch.activeQuotaOverride !== undefined
          ? { activeQuotaOverride: patch.activeQuotaOverride }
          : {}),
      }));
    }
  }

  async setStatus(id: string, status: UserStatus): Promise<AdminUserRecord | null> {
    return this.updateAdmin(id, { status });
  }

  async setQuotaOverride(
    id: string,
    monthlyQuotaOverride: number | null,
    activeQuotaOverride: number | null,
  ): Promise<AdminUserRecord | null> {
    return this.updateAdmin(id, { monthlyQuotaOverride, activeQuotaOverride });
  }

  async softDelete(id: string): Promise<AdminUserRecord | null> {
    const now = new Date();
    try {
      const db = getDb();
      const rows = await db
        .update(users)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(eq(users.id, id), isNull(users.deletedAt)))
        .returning();
      return rows[0] ? toAdminRecord(rows[0]) : null;
    } catch {
      return updateMemoryUserRecord(id, (prev) => (prev.deletedAt ? prev : { ...prev, deletedAt: now }));
    }
  }

  async findQuotaOverridesById(id: string): Promise<QuotaOverridesRecord> {
    const row = await this.findAdminById(id);
    return {
      monthlyQuotaOverride: row?.monthlyQuotaOverride ?? null,
      activeQuotaOverride: row?.activeQuotaOverride ?? null,
    };
  }

  async findNamesAndPhonesByIds(
    ids: string[],
  ): Promise<Map<string, { fullName: string; phone: string }>> {
    const unique = [...new Set(ids.filter((id) => id.length > 0))];
    const map = new Map<string, { fullName: string; phone: string }>();
    if (unique.length === 0) return map;
    try {
      const db = getDb();
      const rows = await db
        .select({ id: users.id, fullName: users.fullName, phone: users.phone })
        .from(users)
        .where(inArray(users.id, unique));
      for (const r of rows) map.set(r.id, { fullName: r.fullName, phone: r.phone });
      return map;
    } catch {
      for (const id of unique) {
        const mem = memoryUsersById.get(id);
        if (mem) map.set(id, { fullName: mem.fullName, phone: mem.phone });
      }
      return map;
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
}
