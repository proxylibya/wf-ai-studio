import { eq } from 'drizzle-orm';
import { getDb } from '../../db/client';
import { users } from '../../db/schema/index';
import {
  createUser,
  countUsers,
  getUserAccessById,
  getUserAccessByPhone,
} from './service/user-service';
import type { CreateUserInput, UserAccessRecord } from './repository/user-repository';

export type { CreateUserInput, UserAccessRecord };
export { createUser, countUsers, getUserAccessById, getUserAccessByPhone };

export async function ensureSeedAdminUser(
  phone: string,
  fullName: string,
  city: string,
): Promise<UserAccessRecord> {
  const existing = await getUserAccessByPhone(phone);
  if (existing) return existing;
  return createUser({ fullName, phone, city, role: 'admin' });
}
