import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  adminUser: {
    id: '00000000-0000-4000-8000-000000000099',
    fullName: 'مدير المنصة',
    phone: '+218910000001',
    city: 'طرابلس',
    shopName: null,
    role: 'admin' as const,
    status: 'active' as const,
    deletedAt: null,
  },
  cred: null as null | {
    id: string;
    userId: string;
    passwordHash: string;
    failedAttempts: number;
    lockedUntil: Date | null;
    mustChangePassword: boolean;
    phoneVerifiedAt: Date | null;
  },
  sessions: new Map<string, { id: string; userId: string; scope: 'merchant' | 'admin'; revokedAt: Date | null }>(),
}));

vi.mock('../../modules/users/index', () => ({
  ensureSeedAdminUser: vi.fn(async () => state.adminUser),
  getUserAccessById: vi.fn(async (id: string) => (id === state.adminUser.id ? state.adminUser : null)),
  getUserAccessByPhone: vi.fn(async (phone: string) => (phone === state.adminUser.phone ? state.adminUser : null)),
  createUser: vi.fn(),
}));

vi.mock('../../modules/auth/repository/credential-repository', () => ({
  CredentialRepository: class {
    async findByUserId(userId: string) {
      return state.cred && state.cred.userId === userId ? state.cred : null;
    }
    async insert(input: { userId: string; passwordHash: string; mustChangePassword?: boolean; phoneVerifiedAt?: Date | null }) {
      state.cred = {
        id: 'cred-admin-1',
        userId: input.userId,
        passwordHash: input.passwordHash,
        failedAttempts: 0,
        lockedUntil: null,
        mustChangePassword: input.mustChangePassword ?? false,
        phoneVerifiedAt: input.phoneVerifiedAt ?? null,
      };
      return state.cred;
    }
  },
}));

vi.mock('../../modules/auth/repository/session-repository', () => ({
  SessionRepository: class {
    async insert(userId: string, scope: 'merchant' | 'admin', expiresAt: Date) {
      const id = `sess-${scope}-1`;
      const rec = { id, userId, scope, createdAt: new Date(), expiresAt, revokedAt: null };
      state.sessions.set(id, rec);
      return rec;
    }
    async findActiveByIdAndScope(id: string, scope: 'merchant' | 'admin') {
      const rec = state.sessions.get(id);
      if (!rec || rec.scope !== scope || rec.revokedAt !== null) return null;
      return rec;
    }
  },
}));

import {
  buildSessionSetCookieHeader,
  ensureSeedAdminAccount,
  getSessionFromCookieHeader,
  issueSession,
  SESSION_COOKIE_NAMES,
} from '../../modules/auth/index';

beforeEach(() => {
  state.cred = null;
  state.sessions.clear();
});

describe('D-010 admin seed and D-082 session scope isolation', () => {
  it('seeds admin credential once with mustChangePassword=true', async () => {
    const first = await ensureSeedAdminAccount();
    expect(first.seeded).toBe(true);
    expect(state.cred?.mustChangePassword).toBe(true);
    const second = await ensureSeedAdminAccount();
    expect(second.seeded).toBe(false);
  });

  it('isolates merchant (7d) and admin (12h) session cookies by scope', async () => {
    const adminSess = await issueSession(state.adminUser.id, 'admin');
    const adminCookie = buildSessionSetCookieHeader('admin', adminSess.token);
    expect(adminCookie).toContain(`${SESSION_COOKIE_NAMES.admin}=`);
    expect(adminCookie).toContain('Max-Age=43200');
    expect(adminCookie).toContain('Path=/');

    const merchantCookie = buildSessionSetCookieHeader('merchant', 'dummy.sig');
    expect(merchantCookie).toContain('Max-Age=604800');
    expect(merchantCookie).toContain('Path=/');

    const pair = adminCookie.split(';')[0] ?? '';
    expect(await getSessionFromCookieHeader(pair, 'admin')).not.toBeNull();
    expect(await getSessionFromCookieHeader(pair, 'merchant')).toBeNull();
  });
});
