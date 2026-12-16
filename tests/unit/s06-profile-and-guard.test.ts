import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as changeAdminPasswordRoute } from '../../app/api/auth/admin/change-password/route';
import { GET as adminSessionRoute } from '../../app/api/auth/admin/session/route';
import { POST as adminSignInRoute } from '../../app/api/auth/admin/sign-in/route';
import { POST as signUpRoute } from '../../app/api/auth/sign-up/route';
import { GET as dashboardRoute } from '../../app/api/admin/dashboard/route';
import { GET as settingsRoute } from '../../app/api/admin/settings/route';
import { POST as changeProfilePasswordRoute } from '../../app/api/profile/password/route';
import { GET as getProfileRoute, PATCH as patchProfileRoute } from '../../app/api/profile/route';
import { getEnv } from '../../shared/env';

function resetMemoryStores() {
  globalThis.__wafarUsersById?.clear();
  globalThis.__wafarUsersByPhone?.clear();
  globalThis.__wafarCredsByUserId?.clear();
  globalThis.__wafarSessions?.clear();
  globalThis.__wafarAuditLogs && (globalThis.__wafarAuditLogs.length = 0);
}

function cookiePair(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

async function signUpMerchant(phone: string, ip: string): Promise<string> {
  const res = await signUpRoute(
    new NextRequest('http://localhost:3000/api/auth/sign-up', {
      method: 'POST',
      headers: { 'x-forwarded-for': ip },
      body: JSON.stringify({
        fullName: 'تاجر تجريبي',
        phone,
        password: 'StrongPassword#2026',
        city: 'طرابلس',
        shopName: 'محل الأمان',
        website: '',
        formStartedAt: Date.now() - 4000,
      }),
    }),
  );
  expect(res.status).toBe(200);
  return cookiePair(res);
}

describe('S06 merchant profile and password revocation', () => {
  beforeEach(resetMemoryStores);

  it('updates non-identifying profile fields and revokes old sessions on password change', async () => {
    const oldCookie = await signUpMerchant('+218912223344', '198.51.100.11');
    const patchRes = await patchProfileRoute(
      new NextRequest('http://localhost:3000/api/profile', {
        method: 'PATCH',
        headers: { cookie: oldCookie },
        body: JSON.stringify({
          fullName: 'سالم الزليتني',
          city: 'مصراتة',
          shopName: 'مؤسسة السالم',
          phone: '+218999999999',
        }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as { ok: true; data: { user: { fullName: string; phone: string; city: string; shopName: string } } };
    expect(patchJson.data.user.fullName).toBe('سالم الزليتني');
    expect(patchJson.data.user.city).toBe('مصراتة');
    expect(patchJson.data.user.phone).toBe('+218912223344');

    const pwRes = await changeProfilePasswordRoute(
      new NextRequest('http://localhost:3000/api/profile/password', {
        method: 'POST',
        headers: { cookie: oldCookie },
        body: JSON.stringify({ currentPassword: 'StrongPassword#2026', newPassword: 'NewStrongPass#2027' }),
      }),
    );
    expect(pwRes.status).toBe(200);
    const freshCookie = cookiePair(pwRes);
    expect(freshCookie).toBeTruthy();
    expect(freshCookie).not.toBe(oldCookie);

    const oldProbe = await getProfileRoute(new NextRequest('http://localhost:3000/api/profile', { headers: { cookie: oldCookie } }));
    expect(oldProbe.status).toBe(401);
    const freshProbe = await getProfileRoute(new NextRequest('http://localhost:3000/api/profile', { headers: { cookie: freshCookie } }));
    expect(freshProbe.status).toBe(200);
  });
});

describe('S06 admin session isolation and mustChangePassword enforcement', () => {
  beforeEach(resetMemoryStores);

  it('rejects guest and merchant sessions on /api/admin/*', async () => {
    const merchantCookie = await signUpMerchant('+218913334455', '198.51.100.12');
    const guestRes = await dashboardRoute(new NextRequest('http://localhost:3000/api/admin/dashboard'));
    expect(guestRes.status).toBe(401);
    const merchantRes = await settingsRoute(new NextRequest('http://localhost:3000/api/admin/settings', { headers: { cookie: merchantCookie } }));
    expect(merchantRes.status).toBe(401);
  });

  it('blocks /api/admin/* with PASSWORD_CHANGE_REQUIRED until seeded admin updates password', async () => {
    const env = getEnv();
    const loginRes = await adminSignInRoute(
      new NextRequest('http://localhost:3000/api/auth/admin/sign-in', {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.13' },
        body: JSON.stringify({
          phone: env.ADMIN_SEED_PHONE,
          password: env.ADMIN_SEED_PASSWORD,
          website: '',
          formStartedAt: Date.now() - 4000,
        }),
      }),
    );
    expect(loginRes.status).toBe(200);
    const adminCookie = cookiePair(loginRes);

    const sessRes = await adminSessionRoute(new NextRequest('http://localhost:3000/api/auth/admin/session', { headers: { cookie: adminCookie } }));
    const sessJson = (await sessRes.json()) as { ok: true; data: { mustChangePassword: boolean; user: { role: string } } };
    expect(sessJson.data.mustChangePassword).toBe(true);
    expect(sessJson.data.user.role).toBe('admin');

    const blockedRes = await dashboardRoute(new NextRequest('http://localhost:3000/api/admin/dashboard', { headers: { cookie: adminCookie } }));
    expect(blockedRes.status).toBe(403);
    const blockedJson = (await blockedRes.json()) as { ok: false; error: { code: string } };
    expect(blockedJson.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const changeRes = await changeAdminPasswordRoute(
      new NextRequest('http://localhost:3000/api/auth/admin/change-password', {
        method: 'POST',
        headers: { cookie: adminCookie },
        body: JSON.stringify({ currentPassword: env.ADMIN_SEED_PASSWORD, newPassword: 'AdminRotatedPass#2026' }),
      }),
    );
    expect(changeRes.status).toBe(200);
    const rotatedCookie = cookiePair(changeRes);

    const allowedRes = await dashboardRoute(new NextRequest('http://localhost:3000/api/admin/dashboard', { headers: { cookie: rotatedCookie } }));
    expect(allowedRes.status).toBe(200);
  });
});
