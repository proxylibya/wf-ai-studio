import { getUserAccessById, type UserAccessRecord } from '../../users/index';
import type { SessionScope } from '../../../shared/constants';
import { createApiError, type ApiError } from '../../../shared/errors';
import { getCredentialMustChangePassword } from './password-service';
import { extractCookieValue, getSessionByToken, SESSION_COOKIE_NAMES } from './session-service';

export type MerchantGuardResult =
  | { ok: true; user: UserAccessRecord }
  | { ok: false; error: ApiError };

export type AdminGuardResult =
  | { ok: true; user: UserAccessRecord; mustChangePassword: boolean }
  | { ok: false; error: ApiError };

async function resolveScopedUser(
  cookieHeader: string | null,
  scope: SessionScope,
): Promise<{ ok: true; user: UserAccessRecord } | { ok: false; error: ApiError }> {
  const token = extractCookieValue(cookieHeader, SESSION_COOKIE_NAMES[scope]);
  const session = await getSessionByToken(token, scope);
  if (!session) {
    return {
      ok: false,
      error: createApiError('UNAUTHORIZED', 'يجب تسجيل الدخول للوصول إلى هذه الخدمة'),
    };
  }
  const user = await getUserAccessById(session.userId);
  if (!user || user.deletedAt !== null || user.role !== scope) {
    return {
      ok: false,
      error: createApiError('UNAUTHORIZED', 'الجلسة غير صالحة، يرجى تسجيل الدخول'),
    };
  }
  if (user.status === 'blocked') {
    return {
      ok: false,
      error: createApiError('ACCOUNT_BLOCKED', 'الحساب محظور، تواصل مع الدعم'),
    };
  }
  return { ok: true, user };
}

export async function requireMerchantSession(
  cookieHeader: string | null,
): Promise<MerchantGuardResult> {
  return resolveScopedUser(cookieHeader, 'merchant');
}

export async function requireAdminSession(
  cookieHeader: string | null,
  options: { allowPendingPasswordChange?: boolean } = {},
): Promise<AdminGuardResult> {
  const resolved = await resolveScopedUser(cookieHeader, 'admin');
  if (!resolved.ok) return resolved;
  const mustChangePassword = await getCredentialMustChangePassword(resolved.user.id);
  if (mustChangePassword && !options.allowPendingPasswordChange) {
    return {
      ok: false,
      error: createApiError('PASSWORD_CHANGE_REQUIRED', 'يجب تغيير كلمة المرور الأولية قبل المتابعة'),
    };
  }
  return { ok: true, user: resolved.user, mustChangePassword };
}
