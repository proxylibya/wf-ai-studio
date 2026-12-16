import { hashPassword } from '../domain/password';
import {
  CredentialRepository,
  type CredentialRecord,
} from '../repository/credential-repository';

export interface CreateCredentialInput {
  userId: string;
  password: string;
  mustChangePassword?: boolean | undefined;
  phoneVerifiedAt?: Date | null | undefined;
}

const defaultRepo = new CredentialRepository();

export async function createCredential(
  input: CreateCredentialInput,
  repo: CredentialRepository = defaultRepo,
): Promise<CredentialRecord> {
  const passwordHash = await hashPassword(input.password);
  return repo.insert({
    userId: input.userId,
    passwordHash,
    mustChangePassword: input.mustChangePassword,
    phoneVerifiedAt: input.phoneVerifiedAt,
  });
}
