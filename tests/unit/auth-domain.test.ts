import { describe, expect, it } from 'vitest';
import {
  COMMON_PASSWORDS,
  SESSION_COOKIE_NAMES,
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  hashPassword,
  isAccountLocked,
  issueOtp,
  lockAccount,
  normalizePassword,
  normalizePhone,
  unlockAccount,
  verifyFormBotGuard,
  verifyOtp,
  verifyPassword,
} from '../../modules/auth/index';
import {
  ForgotPasswordResponseSchema,
  SessionInfoResponseSchema,
  SignInResponseSchema,
  SignUpResponseSchema,
} from '../../shared/contracts/index';

describe('auth phone and password rules (F01-F03)', () => {
  it('accepts strictly Libyan +218 E.164 phone numbers and rejects others', () => {
    expect(normalizePhone('+218912345678')).toEqual({ ok: true, phone: '+218912345678' });
    expect(normalizePhone(' +218 92 234 5678 ')).toEqual({ ok: true, phone: '+218922345678' });
    expect(normalizePhone('+218213601234')).toEqual({ ok: true, phone: '+218213601234' });
    expect(normalizePhone('0912345678').ok).toBe(false);
    expect(normalizePhone('00218912345678').ok).toBe(false);
    expect(normalizePhone('+201012345678').ok).toBe(false);
    expect(normalizePhone('+2180912345678').ok).toBe(false);
  });

  it('enforces password policy and hashing', async () => {
    expect(COMMON_PASSWORDS.has('password123')).toBe(true);
    expect(normalizePassword('short1', '+218912345678').ok).toBe(false);
    expect(normalizePassword('password123', '+218912345678').ok).toBe(false);
    expect(normalizePassword('+218912345678', '+218912345678').ok).toBe(false);
    expect(normalizePassword('StrongLibya#2026', '+218912345678').ok).toBe(true);

    const hash = await hashPassword('Wafar@2026');
    expect(await verifyPassword('Wafar@2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass@2026', hash)).toBe(false);
  });
});

describe('auth schemas, bot guard, lock, and cookie helpers', () => {
  it('validates Zod response schemas and bot/lock/cookie helpers', () => {
    expect(SignUpResponseSchema.safeParse({ step: 'otp_required', message: 'تم' }).success).toBe(true);
    expect(ForgotPasswordResponseSchema.safeParse({ status: 'support_only', message: 'دعم' }).success).toBe(true);
    expect(
      SessionInfoResponseSchema.safeParse({
        user: null,
        otpSettings: { smsEnabled: false, signupOtpRequired: false, passwordResetOtpRequired: false },
      }).success,
    ).toBe(true);
    expect(typeof SignInResponseSchema.safeParse).toBe('function');

    const now = 1_700_000_010_000;
    expect(verifyFormBotGuard({ website: 'spam', formStartedAt: now - 5000, nowMs: now })).not.toBeNull();
    expect(verifyFormBotGuard({ website: '', formStartedAt: now - 500, nowMs: now })).not.toBeNull();
    expect(verifyFormBotGuard({ website: '', formStartedAt: now - 3000, nowMs: now })).toBeNull();
    expect(verifyFormBotGuard({ website: '', formStartedAt: now + 5000, nowMs: now })).toBeNull();

    expect(isAccountLocked({ lockedUntil: new Date(now + 60_000) }, new Date(now))).toBe(true);
    expect(isAccountLocked({ lockedUntil: new Date(now - 1000) }, new Date(now))).toBe(false);
    expect(SESSION_COOKIE_NAMES.merchant).not.toBe(SESSION_COOKIE_NAMES.admin);
    expect(typeof lockAccount).toBe('function');
    expect(typeof unlockAccount).toBe('function');
    expect(typeof issueOtp).toBe('function');
    expect(typeof verifyOtp).toBe('function');

    expect(buildSessionSetCookieHeader('merchant', 'abc.sig', 3600)).toContain(SESSION_COOKIE_NAMES.merchant);
    expect(buildClearSessionCookieHeader('admin')).toContain('Max-Age=0');
  });
});
