import {
  createUser,
  countUsers,
  getQuotaOverrides,
  getUserAccessById,
  getUserAccessByPhone,
} from './service/user-service';
import type {
  CreateUserInput,
  QuotaOverridesRecord,
  UserAccessRecord,
} from './repository/user-repository';

export type { CreateUserInput, QuotaOverridesRecord, UserAccessRecord };
export { createUser, countUsers, getQuotaOverrides, getUserAccessById, getUserAccessByPhone };

export async function ensureSeedAdminUser(
  phone: string,
  fullName: string,
  city: string,
): Promise<UserAccessRecord> {
  const existing = await getUserAccessByPhone(phone);
  if (existing) return existing;
  return createUser({ fullName, phone, city, role: 'admin' });
}
