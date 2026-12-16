import { LIMITS } from '../../../shared/constants';
import { CredentialRepository } from '../repository/credential-repository';

const defaultRepo = new CredentialRepository();

export function isAccountLocked(
  credential: { lockedUntil: Date | null },
  now: Date = new Date(),
): boolean {
  if (!credential.lockedUntil) return false;
  return credential.lockedUntil.getTime() > now.getTime();
}

export async function lockAccount(
  userId: string,
  failedAttempts: number = LIMITS.LOCK_MAX_ATTEMPTS,
  repo: CredentialRepository = defaultRepo,
): Promise<Date> {
  const lockedUntil = new Date(Date.now() + LIMITS.LOCK_MINUTES * 60_000);
  await repo.updateLockState(userId, failedAttempts, lockedUntil);
  return lockedUntil;
}

export async function unlockAccount(
  userId: string,
  repo: CredentialRepository = defaultRepo,
): Promise<void> {
  await repo.updateLockState(userId, 0, null);
}
