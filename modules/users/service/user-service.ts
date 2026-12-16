import {
  UserRepository,
  type CreateUserInput,
  type QuotaOverridesRecord,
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
