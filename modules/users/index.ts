import {
  adminGetUserById,
  adminListUsers,
  adminUpdateUser,
  countUsers,
  createUser,
  getQuotaOverrides,
  getUserAccessById,
  getUserAccessByPhone,
  getUserNamesAndPhones,
  setQuotaOverride,
  setUserStatus,
  softDeleteUser,
  updateUserProfile,
} from './service/user-service';
import type {
  AdminUserRecord,
  AdminUserUpdatePatch,
  CreateUserInput,
  QuotaOverridesRecord,
  UpdateUserProfileInput,
  UserAccessRecord,
} from './repository/user-repository';

export type {
  AdminUserRecord,
  AdminUserUpdatePatch,
  CreateUserInput,
  QuotaOverridesRecord,
  UpdateUserProfileInput,
  UserAccessRecord,
};
export {
  adminGetUserById,
  adminListUsers,
  adminUpdateUser,
  countUsers,
  createUser,
  getQuotaOverrides,
  getUserAccessById,
  getUserAccessByPhone,
  getUserNamesAndPhones,
  setQuotaOverride,
  setUserStatus,
  softDeleteUser,
  updateUserProfile,
};

export async function ensureSeedAdminUser(
  phone: string,
  fullName: string,
  city: string,
): Promise<UserAccessRecord> {
  const existing = await getUserAccessByPhone(phone);
  if (existing) return existing;
  return createUser({ fullName, phone, city, role: 'admin' });
}

export async function ensureSeedDevUser(
  phone: string,
  fullName: string,
  city: string,
  shopName: string | null = null,
): Promise<UserAccessRecord> {
  const existing = await getUserAccessByPhone(phone);
  if (existing) return existing;
  return createUser({ fullName, phone, city, shopName, role: 'merchant' });
}
