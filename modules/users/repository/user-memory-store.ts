import crypto from 'node:crypto';
import type { UserRole, UserStatus } from '../../../shared/constants';
import type { AdminListQuery } from '../../../shared/contracts/index';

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

export interface AdminUserRecord extends UserAccessRecord {
  monthlyQuotaOverride: number | null;
  activeQuotaOverride: number | null;
  createdAt: Date;
}

export interface CreateUserInput {
  fullName: string;
  phone: string;
  city: string;
  shopName?: string | null | undefined;
  role?: UserRole | undefined;
}

export interface UpdateUserProfileInput {
  fullName: string;
  city: string;
  shopName: string | null;
}

export interface AdminUserUpdatePatch {
  fullName?: string | undefined;
  city?: string | undefined;
  shopName?: string | null | undefined;
  status?: UserStatus | undefined;
  monthlyQuotaOverride?: number | null | undefined;
  activeQuotaOverride?: number | null | undefined;
}

type MemoryUserEntry = UserAccessRecord | AdminUserRecord;

function toAdminMemoryRecord(entry: MemoryUserEntry): AdminUserRecord {
  return {
    ...entry,
    monthlyQuotaOverride: 'monthlyQuotaOverride' in entry ? entry.monthlyQuotaOverride : null,
    activeQuotaOverride: 'activeQuotaOverride' in entry ? entry.activeQuotaOverride : null,
    createdAt: 'createdAt' in entry ? entry.createdAt : new Date(0),
  };
}

declare global {
  var __wafarUsersById: Map<string, MemoryUserEntry> | undefined;
  var __wafarUsersByPhone: Map<string, MemoryUserEntry> | undefined;
}

export const memoryUsersById = (globalThis.__wafarUsersById ??= new Map<string, MemoryUserEntry>());
const memoryUsersByPhone = (globalThis.__wafarUsersByPhone ??= new Map<
  string,
  MemoryUserEntry
>());

export function findMemoryAdminById(id: string): AdminUserRecord | null {
  const rec = memoryUsersById.get(id);
  return rec ? toAdminMemoryRecord(rec) : null;
}

export function findMemoryAdminByPhone(phone: string): AdminUserRecord | null {
  const rec = memoryUsersByPhone.get(phone);
  return rec ? toAdminMemoryRecord(rec) : null;
}

export function insertMemoryUser(input: CreateUserInput): AdminUserRecord {
  const rec: AdminUserRecord = {
    id: crypto.randomUUID(),
    fullName: input.fullName,
    phone: input.phone,
    city: input.city,
    shopName: input.shopName ?? null,
    role: input.role ?? 'merchant',
    status: 'active',
    deletedAt: null,
    monthlyQuotaOverride: null,
    activeQuotaOverride: null,
    createdAt: new Date(),
  };
  memoryUsersById.set(rec.id, rec);
  memoryUsersByPhone.set(rec.phone, rec);
  return rec;
}

export function updateMemoryUserRecord(
  id: string,
  updater: (prev: AdminUserRecord) => AdminUserRecord,
): AdminUserRecord | null {
  const existing = memoryUsersById.get(id);
  if (!existing) return null;
  const next = updater(toAdminMemoryRecord(existing));
  memoryUsersById.set(id, next);
  memoryUsersByPhone.set(next.phone, next);
  return next;
}

export function listMemoryAdminUsers(query: AdminListQuery): {
  items: AdminUserRecord[];
  totalCount: number;
} {
  const q = query.q.trim().toLowerCase();
  const filtered = [...memoryUsersById.values()]
    .map(toAdminMemoryRecord)
    .filter((u) => {
      if (!q) return true;
      const text = `${u.fullName} ${u.phone} ${u.city} ${u.shopName ?? ''}`.toLowerCase();
      return text.includes(q);
    });
  const factor = query.dir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => compareMemoryUsers(a, b, query.sort) * factor);
  const offset = (query.page - 1) * query.pageSize;
  return { items: filtered.slice(offset, offset + query.pageSize), totalCount: filtered.length };
}

function compareMemoryUsers(a: AdminUserRecord, b: AdminUserRecord, sort: string): number {
  switch (sort) {
    case 'fullName':
      return a.fullName.localeCompare(b.fullName, 'ar');
    case 'phone':
      return a.phone.localeCompare(b.phone);
    case 'city':
      return a.city.localeCompare(b.city, 'ar');
    case 'status':
      return a.status.localeCompare(b.status);
    default:
      return (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0);
  }
}
