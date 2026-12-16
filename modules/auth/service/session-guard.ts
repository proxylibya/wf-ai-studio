import { getUserAccessById, type UserAccessRecord } from '../../users/index';
import { createApiError, type ApiError } from '../../../shared/errors';
import { extractCookieValue, getSessionByToken, SESSION_COOKIE_NAMES } from './session-service';

export type MerchantGuardResult =
  | { ok: true; user: UserAccessRecord }
  | { ok: false; error: ApiError };

export async function requireMerchantSession(
  cookieHeader: string | null,
): Promise<MerchantGuardResult> {
  const token = extractCookieValue(cookieHeader, SESSION_COOKIE_NAMES.merchant);
  const session = await getSessionByToken(token, 'merchant');
  if (!session) {
    return {
      ok: false,
      error: createApiError('UNAUTHORIZED', 'يجب تسجيل الدخول للوصول إلى هذه الخدمة'),
    };
  }
  const user = await getUserAccessById(session.userId);
  if (!user || user.deletedAt !== null || user.role !== 'merchant') {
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
