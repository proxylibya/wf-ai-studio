import { getUserAccessByPhone, type UserAccessRecord } from '../../users/index';
import type { SessionScope } from '../../../shared/constants';
import type { SignInRequest, SignInResponse } from '../../../shared/contracts/index';
import { createApiError, type ApiError } from '../../../shared/errors';
import { LIMITS } from '../../../shared/constants';
import { RateLimitRepository, verifyFormBotGuard } from '../domain/bot-guard';
import { verifyPassword } from '../domain/password';
import { normalizePhone } from '../domain/phone';
import { CredentialRepository, type CredentialRecord } from '../repository/credential-repository';
import { isAccountLocked, lockAccount, unlockAccount } from './lock-service';
import { issueSession } from './session-service';

export type SignInServiceResult =
  | { ok: true; data: SignInResponse; setCookieHeader: string }
  | { ok: false; error: ApiError };

const INVALID_CREDENTIALS_MSG = 'رقم الهاتف أو كلمة المرور غير صحيحة';

async function handleFailedPassword(
  userId: string,
  currentAttempts: number,
  credRepo: CredentialRepository,
): Promise<SignInServiceResult> {
  const nextAttempts = currentAttempts + 1;
  if (nextAttempts >= LIMITS.LOCK_MAX_ATTEMPTS) {
    await lockAccount(userId, nextAttempts, credRepo);
    return {
      ok: false,
      error: createApiError('ACCOUNT_LOCKED', 'تم قفل الحساب مؤقتا بسبب محاولات متكررة'),
    };
  }
  await credRepo.updateLockState(userId, nextAttempts, null);
  return { ok: false, error: createApiError('UNAUTHORIZED', INVALID_CREDENTIALS_MSG) };
}

async function verifyUserAndCredential(
  user: UserAccessRecord | null,
  cred: CredentialRecord | null,
  scope: SessionScope,
  password: string,
  credRepo: CredentialRepository,
): Promise<{ ok: true; user: UserAccessRecord; cred: CredentialRecord } | { ok: false; result: SignInServiceResult }> {
  if (!user || user.deletedAt !== null || user.role !== scope || !cred) {
    return {
      ok: false,
      result: { ok: false, error: createApiError('UNAUTHORIZED', INVALID_CREDENTIALS_MSG) },
    };
  }
  if (isAccountLocked(cred)) {
    return {
      ok: false,
      result: { ok: false, error: createApiError('ACCOUNT_LOCKED', 'تم قفل الحساب مؤقتا، حاول لاحقا') },
    };
  }
  if (user.status === 'blocked') {
    return {
      ok: false,
      result: { ok: false, error: createApiError('ACCOUNT_BLOCKED', 'الحساب محظور، تواصل مع الدعم') },
    };
  }
  const matched = await verifyPassword(password, cred.passwordHash);
  if (!matched) {
    return { ok: false, result: await handleFailedPassword(user.id, cred.failedAttempts, credRepo) };
  }
  return { ok: true, user, cred };
}

export async function signInWithScope(
  input: SignInRequest,
  scope: SessionScope,
  clientIp: string,
): Promise<SignInServiceResult> {
  const botError = verifyFormBotGuard({ website: input.website, formStartedAt: input.formStartedAt });
  if (botError) return { ok: false, error: botError };
  const rateError = await new RateLimitRepository().consume(`signin:${clientIp}`);
  if (rateError) return { ok: false, error: rateError };
  const phoneRes = normalizePhone(input.phone);
  if (!phoneRes.ok) {
    return { ok: false, error: createApiError('UNAUTHORIZED', INVALID_CREDENTIALS_MSG) };
  }
  const credRepo = new CredentialRepository();
  const user = await getUserAccessByPhone(phoneRes.phone);
  const cred = user ? await credRepo.findByUserId(user.id) : null;
  const check = await verifyUserAndCredential(user, cred, scope, input.password, credRepo);
  if (!check.ok) return check.result;
  if (check.cred.failedAttempts > 0 || check.cred.lockedUntil !== null) {
    await unlockAccount(check.user.id, credRepo);
  }
  const session = await issueSession(check.user.id, scope);
  return {
    ok: true,
    data: {
      user: {
        id: check.user.id,
        fullName: check.user.fullName,
        phone: check.user.phone,
        city: check.user.city,
        shopName: check.user.shopName,
        role: check.user.role,
      },
      ...(check.cred.mustChangePassword ? { mustChangePassword: true } : {}),
    },
    setCookieHeader: session.setCookieHeader,
  };
}
