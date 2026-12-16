import { LIMITS, type UserStatus } from '../../../shared/constants';
import type { AdminListQuery } from '../../../shared/contracts/index';
import {
  UserRepository,
  type AdminUserRecord,
  type AdminUserUpdatePatch,
  type CreateUserInput,
  type QuotaOverridesRecord,
  type UpdateUserProfileInput,
  type UserAccessRecord,
} from '../repository/user-repository';

const defaultRepo = new UserRepository();

export async function createUser(
  input: CreateUserInput,
  repo: UserRepository = defaultRepo,
): Promise<UserAccessRecord> {
  return repo.insert(input);
}

export async function getUserAccessByPhone(
  phone: string,
  repo: UserRepository = defaultRepo,
): Promise<UserAccessRecord | null> {
  return repo.findByPhone(phone);
}

export async function getUserAccessById(
  id: string,
  repo: UserRepository = defaultRepo,
): Promise<UserAccessRecord | null> {
  return repo.findById(id);
}

export async function getQuotaOverrides(
  userId: string,
  repo: UserRepository = defaultRepo,
): Promise<QuotaOverridesRecord> {
  return repo.findQuotaOverridesById(userId);
}

export async function countUsers(repo: UserRepository = defaultRepo): Promise<number> {
  return repo.countAll();
}

export async function updateUserProfile(
  userId: string,
  input: UpdateUserProfileInput,
  repo: UserRepository = defaultRepo,
): Promise<UserAccessRecord | null> {
  return repo.updateProfile(userId, {
    fullName: input.fullName.trim(),
    city: input.city,
    shopName: input.shopName?.trim() || null,
  });
}

export async function adminListUsers(
  query: AdminListQuery,
  repo: UserRepository = defaultRepo,
): Promise<{ items: AdminUserRecord[]; totalCount: number }> {
  return repo.listAdmin(query);
}

export async function adminGetUserById(
  userId: string,
  repo: UserRepository = defaultRepo,
): Promise<AdminUserRecord | null> {
  return repo.findAdminById(userId);
}

export async function adminUpdateUser(
  userId: string,
  patch: AdminUserUpdatePatch,
  repo: UserRepository = defaultRepo,
): Promise<AdminUserRecord | null> {
  const normalized: AdminUserUpdatePatch = { ...patch };
  if (normalized.monthlyQuotaOverride !== undefined && normalized.monthlyQuotaOverride !== null) {
    normalized.monthlyQuotaOverride = Math.min(
      Math.max(1, normalized.monthlyQuotaOverride),
      LIMITS.ADMIN_MONTHLY_OVERRIDE,
    );
  }
  if (normalized.activeQuotaOverride !== undefined && normalized.activeQuotaOverride !== null) {
    normalized.activeQuotaOverride = Math.min(
      Math.max(1, normalized.activeQuotaOverride),
      LIMITS.ADMIN_ACTIVE_OVERRIDE,
    );
  }
  return repo.updateAdmin(userId, normalized);
}

export async function setUserStatus(
  userId: string,
  status: UserStatus,
  repo: UserRepository = defaultRepo,
): Promise<AdminUserRecord | null> {
  return repo.setStatus(userId, status);
}

export async function setQuotaOverride(
  userId: string,
  monthlyQuotaOverride: number | null,
  activeQuotaOverride: number | null,
  repo: UserRepository = defaultRepo,
): Promise<AdminUserRecord | null> {
  return adminUpdateUser(userId, { monthlyQuotaOverride, activeQuotaOverride }, repo);
}

export async function softDeleteUser(
  userId: string,
  repo: UserRepository = defaultRepo,
): Promise<AdminUserRecord | null> {
  return repo.softDelete(userId);
}

export async function getUserNamesAndPhones(
  ids: string[],
  repo: UserRepository = defaultRepo,
): Promise<Map<string, { fullName: string; phone: string }>> {
  return repo.findNamesAndPhonesByIds(ids);
}
