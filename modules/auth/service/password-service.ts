import type { SessionScope } from '../../../shared/constants';
import { createApiError, type ApiError } from '../../../shared/errors';
import { hashPassword, normalizePassword, verifyPassword } from '../domain/password';
import { CredentialRepository } from '../repository/credential-repository';
import { issueSession, revokeAllSessions } from './session-service';

export type PasswordChangeResult =
  | { ok: true; setCookieHeader: string; message: string }
  | { ok: false; error: ApiError };

async function changePasswordForScope(input: {
  userId: string;
  phone: string;
  currentPassword: string;
  newPassword: string;
  scope: SessionScope;
  credRepo?: CredentialRepository;
}): Promise<PasswordChangeResult> {
  const credRepo = input.credRepo ?? new CredentialRepository();
  const cred = await credRepo.findByUserId(input.userId);
  if (!cred) {
    return { ok: false, error: createApiError('UNAUTHORIZED', 'تعذر التحقق من بيانات الحساب') };
  }
  const matchesCurrent = await verifyPassword(input.currentPassword, cred.passwordHash);
  if (!matchesCurrent) {
    return { ok: false, error: createApiError('UNAUTHORIZED', 'كلمة المرور الحالية غير صحيحة') };
  }
  if (input.currentPassword === input.newPassword) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'يجب أن تختلف كلمة المرور الجديدة عن الحالية'),
    };
  }
  const policy = normalizePassword(input.newPassword, input.phone);
  if (!policy.ok) {
    return { ok: false, error: policy.error };
  }
  const nextHash = await hashPassword(policy.password);
  await credRepo.updatePasswordHash(input.userId, nextHash);
  await revokeAllSessions(input.userId);
  const freshSession = await issueSession(input.userId, input.scope);
  return {
    ok: true,
    setCookieHeader: freshSession.setCookieHeader,
    message: 'تم تحديث كلمة المرور وإبطال الجلسات السابقة',
  };
}

export async function changeMerchantPassword(
  userId: string,
  phone: string,
  currentPassword: string,
  newPassword: string,
  credRepo?: CredentialRepository,
): Promise<PasswordChangeResult> {
  return changePasswordForScope({
    userId,
    phone,
    currentPassword,
    newPassword,
    scope: 'merchant',
    ...(credRepo ? { credRepo } : {}),
  });
}

export async function changeAdminInitialPassword(
  userId: string,
  phone: string,
  currentPassword: string,
  newPassword: string,
  credRepo?: CredentialRepository,
): Promise<PasswordChangeResult> {
  return changePasswordForScope({
    userId,
    phone,
    currentPassword,
    newPassword,
    scope: 'admin',
    ...(credRepo ? { credRepo } : {}),
  });
}

export async function getCredentialMustChangePassword(
  userId: string,
  credRepo: CredentialRepository = new CredentialRepository(),
): Promise<boolean> {
  const cred = await credRepo.findByUserId(userId);
  return cred?.mustChangePassword ?? false;
}
