import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  otpSettings: { smsEnabled: false, signupOtpRequired: false, passwordResetOtpRequired: false },
  usersByPhone: new Map<
    string,
    {
      id: string;
      fullName: string;
      phone: string;
      city: string;
      shopName: string | null;
      role: 'merchant' | 'admin';
      status: 'active' | 'blocked';
      deletedAt: Date | null;
    }
  >(),
  credentialsByUserId: new Map<
    string,
    {
      id: string;
      userId: string;
      passwordHash: string;
      failedAttempts: number;
      lockedUntil: Date | null;
      mustChangePassword: boolean;
      phoneVerifiedAt: Date | null;
    }
  >(),
  sessions: new Map<
    string,
    { id: string; userId: string; scope: 'merchant' | 'admin'; revokedAt: Date | null }
  >(),
  issuedOtpCodes: new Map<string, string>(),
}));

vi.mock('../../modules/admin/index', () => ({
  getOtpSettings: vi.fn(async () => state.otpSettings),
}));

vi.mock('../../modules/users/index', () => ({
  getUserAccessByPhone: vi.fn(async (phone: string) => state.usersByPhone.get(phone) ?? null),
  getUserAccessById: vi.fn(
    async (id: string) => [...state.usersByPhone.values()].find((u) => u.id === id) ?? null,
  ),
  createUser: vi.fn(
    async (input: { fullName: string; phone: string; city: string; shopName?: string | null }) => {
      const user = {
        id: `00000000-0000-4000-8000-00000000000${state.usersByPhone.size + 1}`,
        fullName: input.fullName,
        phone: input.phone,
        city: input.city,
        shopName: input.shopName ?? null,
        role: 'merchant' as const,
        status: 'active' as const,
        deletedAt: null,
      };
      state.usersByPhone.set(user.phone, user);
      return user;
    },
  ),
}));

vi.mock('../../modules/auth/repository/credential-repository', () => ({
  CredentialRepository: class {
    async findByUserId(userId: string) {
      return state.credentialsByUserId.get(userId) ?? null;
    }
    async insert(input: { userId: string; passwordHash: string; mustChangePassword?: boolean; phoneVerifiedAt?: Date | null }) {
      const row = {
        id: `cred-${input.userId}`,
        userId: input.userId,
        passwordHash: input.passwordHash,
        failedAttempts: 0,
        lockedUntil: null,
        mustChangePassword: input.mustChangePassword ?? false,
        phoneVerifiedAt: input.phoneVerifiedAt ?? null,
      };
      state.credentialsByUserId.set(input.userId, row);
      return row;
    }
    async updateLockState(id: string, attempts: number, lockedUntil: Date | null) {
      const row = state.credentialsByUserId.get(id);
      if (row) {
        row.failedAttempts = attempts;
        row.lockedUntil = lockedUntil;
      }
    }
    async updatePasswordHash(id: string, hash: string) {
      const row = state.credentialsByUserId.get(id);
      if (row) {
        row.passwordHash = hash;
        row.mustChangePassword = false;
        row.failedAttempts = 0;
        row.lockedUntil = null;
      }
    }
  },
}));

vi.mock('../../modules/auth/repository/session-repository', () => ({
  SessionRepository: class {
    async insert(userId: string, scope: 'merchant' | 'admin', expiresAt: Date) {
      const id = `sess-${Date.now()}-${Math.random()}`;
      const rec = { id, userId, scope, createdAt: new Date(), expiresAt, revokedAt: null };
      state.sessions.set(id, rec);
      return rec;
    }
    async findActiveByIdAndScope(id: string, scope: 'merchant' | 'admin') {
      const s = state.sessions.get(id);
      if (!s || s.scope !== scope || s.revokedAt !== null) return null;
      return s;
    }
    async revokeById(id: string) {
      const s = state.sessions.get(id);
      if (s) s.revokedAt = new Date();
    }
    async revokeAllByUserId(userId: string) {
      for (const rec of state.sessions.values()) {
        if (rec.userId === userId) rec.revokedAt = new Date();
      }
    }
  },
}));

vi.mock('../../modules/auth/domain/bot-guard', () => ({
  RateLimitRepository: class {
    async consume() {
      return null;
    }
  },
  verifyFormBotGuard: () => null,
}));

vi.mock('../../modules/auth/service/otp-service', () => ({
  issueOtp: vi.fn(async (input: { phone: string }) => {
    state.issuedOtpCodes.set(input.phone, '482913');
    return { ok: true, expiresAt: new Date(Date.now() + 600000), devCode: '482913' };
  }),
  verifyOtp: vi.fn(async (input: { phone: string; code: string }) => {
    if (state.issuedOtpCodes.get(input.phone) === input.code) {
      state.issuedOtpCodes.delete(input.phone);
      return { ok: true };
    }
    return { ok: false, error: { code: 'OTP_INVALID' as const, message: 'رمز التحقق غير صحيح' } };
  }),
}));

import { handleForgotPassword, signInWithScope, signUpMerchant } from '../../modules/auth/index';

beforeEach(() => {
  state.otpSettings = { smsEnabled: false, signupOtpRequired: false, passwordResetOtpRequired: false };
  state.usersByPhone.clear();
  state.credentialsByUserId.clear();
  state.sessions.clear();
  state.issuedOtpCodes.clear();
});

describe('auth F01-F02 direct signup and lockout', () => {
  it('signs up directly when OTP is disabled and locks after 5 failed logins', async () => {
    const t = Date.now() - 5000;
    const res = await signUpMerchant(
      { fullName: 'أحمد الليبي', phone: '+218911112233', password: 'StrongPassword#2026', city: 'طرابلس', formStartedAt: t },
      '10.0.0.1',
    );
    expect(res.ok).toBe(true);
    const unknown = await signInWithScope({ phone: '+218919998877', password: 'WrongPassword#1', formStartedAt: t }, 'merchant', '10.0.0.1');
    for (let i = 0; i < 4; i += 1) {
      const fail = await signInWithScope({ phone: '+218911112233', password: 'WrongPassword#1', formStartedAt: t }, 'merchant', '10.0.0.1');
      if (!fail.ok && !unknown.ok) expect(fail.error.message).toBe(unknown.error.message);
    }
    const fifth = await signInWithScope({ phone: '+218911112233', password: 'WrongPassword#1', formStartedAt: t }, 'merchant', '10.0.0.1');
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) expect(fifth.error.code).toBe('ACCOUNT_LOCKED');
  });
});

describe('auth F01/F03 OTP enabled, disabled, and admin scope isolation', () => {
  it('verifies OTP signup, password reset session revocation, support-only fallback, and admin isolation', async () => {
    const t = Date.now() - 5000;
    const closedForgot = await handleForgotPassword({ action: 'request_otp', phone: '+218911112233', formStartedAt: t }, '10.0.0.3');
    expect(closedForgot.ok && closedForgot.data.status === 'support_only').toBe(true);

    state.otpSettings = { smsEnabled: true, signupOtpRequired: true, passwordResetOtpRequired: true };
    const step1 = await signUpMerchant({ fullName: 'سالم بنغازي', phone: '+218922223344', password: 'StrongPassword#2026', city: 'بنغازي', formStartedAt: t }, '10.0.0.2');
    expect(step1.ok && step1.data.step === 'otp_required').toBe(true);
    const step2 = await signUpMerchant({ fullName: 'سالم بنغازي', phone: '+218922223344', password: 'StrongPassword#2026', city: 'بنغازي', otpCode: '482913', formStartedAt: t }, '10.0.0.2');
    expect(step2.ok && step2.data.step === 'authenticated').toBe(true);

    await handleForgotPassword({ action: 'request_otp', phone: '+218922223344', formStartedAt: t }, '10.0.0.2');
    const resetDone = await handleForgotPassword({ action: 'confirm_reset', phone: '+218922223344', otpCode: '482913', newPassword: 'UpdatedPassword#2026', formStartedAt: t }, '10.0.0.2');
    expect(resetDone.ok).toBe(true);
    expect([...state.sessions.values()].every((s) => s.revokedAt !== null)).toBe(true);

    const adminAttempt = await signInWithScope({ phone: '+218922223344', password: 'UpdatedPassword#2026', formStartedAt: t }, 'admin', '10.0.0.3');
    expect(!adminAttempt.ok && adminAttempt.error.code === 'UNAUTHORIZED').toBe(true);
  });
});
