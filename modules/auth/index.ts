import type { SessionScope } from '../../shared/constants';
import { extractCookieValue, getSessionByToken, SESSION_COOKIE_NAMES } from './service/session-service';

export { normalizePhone } from './domain/phone';
export { COMMON_PASSWORDS, hashPassword, normalizePassword, verifyPassword } from './domain/password';
export { RateLimitRepository, verifyFormBotGuard } from './domain/bot-guard';
export { createCredential } from './service/credential-service';
export { isAccountLocked, lockAccount, unlockAccount } from './service/lock-service';
export { issueOtp, verifyOtp } from './service/otp-service';
export {
  changeAdminInitialPassword,
  changeMerchantPassword,
  getCredentialMustChangePassword,
  type PasswordChangeResult,
} from './service/password-service';
export {
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  extractCookieValue,
  getSessionByToken,
  issueSession,
  revokeAllSessions,
  revokeSessionByToken,
  SESSION_COOKIE_NAMES,
} from './service/session-service';
export { signUpMerchant } from './service/sign-up-service';
export { signInWithScope } from './service/sign-in-service';
export { ensureSeedAdminAccount } from './service/seed-admin-service';
export { ensureSeedDevAccount } from './service/seed-dev-user-service';
export { forgotPasswordFlow, forgotPasswordFlow as handleForgotPassword } from './service/forgot-password-service';
export {
  requireAdminSession,
  requireMerchantSession,
  type AdminGuardResult,
  type MerchantGuardResult,
} from './service/session-guard';

export async function getSessionFromCookieHeader(cookieHeader: string | null, scope: SessionScope) {
  const token = extractCookieValue(cookieHeader, SESSION_COOKIE_NAMES[scope]);
  return getSessionByToken(token, scope);
}
