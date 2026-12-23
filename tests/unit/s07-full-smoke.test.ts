import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as auditLogRoute } from '../../app/api/admin/audit-log/route';
import { GET as dashboardRoute } from '../../app/api/admin/dashboard/route';
import { POST as changeAdminPasswordRoute } from '../../app/api/auth/admin/change-password/route';
import { POST as adminSignInRoute } from '../../app/api/auth/admin/sign-in/route';
import { POST as signUpRoute } from '../../app/api/auth/sign-up/route';
import { DELETE as removeBookmarkRoute } from '../../app/api/bookmarks/[partId]/route';
import { GET as listBookmarksRoute, POST as addBookmarkRoute } from '../../app/api/bookmarks/route';
import { POST as uploadCatalogRoute } from '../../app/api/catalogs/upload/route';
import { GET as searchPartsRoute } from '../../app/api/parts/search/route';
import { getEnv } from '../../shared/env';

function resetSmokeStores() {
  globalThis.__wafarUsersById?.clear();
  globalThis.__wafarUsersByPhone?.clear();
  globalThis.__wafarCredsByUserId?.clear();
  globalThis.__wafarSessions?.clear();
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarProcessingTasks?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarBookmarks?.clear();
  globalThis.__wafarAuditLogs && (globalThis.__wafarAuditLogs.length = 0);
}

function firstCookie(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

async function runMerchantSignUpAndUpload(): Promise<{ cookie: string; partId: string }> {
  const signUpRes = await signUpRoute(
    new NextRequest('http://localhost:3000/api/auth/sign-up', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.55' },
      body: JSON.stringify({
        fullName: 'تاجر الدخان الكامل',
        phone: '+218916667788',
        password: 'SmokePassword#2026',
        city: 'طرابلس',
        shopName: 'ورشة الدخان',
        website: '',
        formStartedAt: Date.now() - 4000,
      }),
    }),
  );
  expect(signUpRes.status).toBe(200);
  const cookie = firstCookie(signUpRes);

  const fixtureBytes = fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/golden/catalog-sample.xlsx'));
  const form = new FormData();
  form.set('file', new File([fixtureBytes], 'catalog-sample.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const uploadRes = await uploadCatalogRoute(
    new NextRequest('http://localhost:3000/api/catalogs/upload', {
      method: 'POST',
      headers: { cookie, origin: 'http://localhost:3000' },
      body: form,
    }),
  );
  expect(uploadRes.status).toBe(200);

  const uploadJson = (await uploadRes.json()) as { ok: true; data: { catalog: { id: string; status: string } } };
  expect(uploadJson.data.catalog.status).toBe('uploaded');
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline && globalThis.__wafarCatalogs?.get(uploadJson.data.catalog.id)?.status !== 'completed') {
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  expect(globalThis.__wafarCatalogs?.get(uploadJson.data.catalog.id)?.status).toBe('completed');

  const merchantSearch = await searchPartsRoute(new NextRequest('http://localhost:3000/api/parts/search?pageSize=20', { headers: { cookie } }));
  const merchantJson = (await merchantSearch.json()) as { ok: true; data: { viewer: string; items: Array<Record<string, unknown>> } };
  expect(merchantJson.data.viewer).toBe('merchant');
  expect(merchantJson.data.items.length).toBeGreaterThan(0);
  expect(typeof merchantJson.data.items[0]?.pricePrimary).toBe('string');

  const guestSearch = await searchPartsRoute(new NextRequest('http://localhost:3000/api/parts/search?pageSize=20&sort=pricePrimary'));
  const guestJson = (await guestSearch.json()) as { ok: true; data: { viewer: string; items: Array<Record<string, unknown>> } };
  expect(guestJson.data.viewer).toBe('guest');
  expect(guestJson.data.items.length).toBeGreaterThan(0);
  expect('pricePrimary' in (guestJson.data.items[0] ?? {})).toBe(false);

  return { cookie, partId: String(merchantJson.data.items[0]?.id ?? '') };
}

async function runCartAndAdminSmoke(cookie: string, partId: string): Promise<void> {
  const addRes = await addBookmarkRoute(
    new NextRequest('http://localhost:3000/api/bookmarks', {
      method: 'POST',
      headers: { cookie, origin: 'http://localhost:3000' },
      body: JSON.stringify({ partId }),
    }),
  );
  expect(addRes.status).toBe(200);
  const cartJson = (await (await listBookmarksRoute(new NextRequest('http://localhost:3000/api/bookmarks', { headers: { cookie } }))).json()) as { ok: true; data: { items: Array<Record<string, unknown>> } };
  expect(cartJson.data.items.length).toBe(1);
  expect('pricePrimary' in (cartJson.data.items[0] ?? {})).toBe(false);
  expect((await removeBookmarkRoute(new NextRequest(`http://localhost:3000/api/bookmarks/${partId}`, { method: 'DELETE', headers: { cookie, origin: 'http://localhost:3000' } }), { params: Promise.resolve({ partId }) })).status).toBe(200);

  const env = getEnv();
  const adminSignInRes = await adminSignInRoute(
    new NextRequest('http://localhost:3000/api/auth/admin/sign-in', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.56' },
      body: JSON.stringify({
        phone: env.ADMIN_SEED_PHONE,
        password: env.ADMIN_SEED_PASSWORD,
        website: '',
        formStartedAt: Date.now() - 4000,
      }),
    }),
  );
  expect(adminSignInRes.status).toBe(200);
  const adminCookie = firstCookie(adminSignInRes);

  const pwChangeRes = await changeAdminPasswordRoute(
    new NextRequest('http://localhost:3000/api/auth/admin/change-password', {
      method: 'POST',
      headers: { cookie: adminCookie, origin: 'http://localhost:3000' },
      body: JSON.stringify({ currentPassword: env.ADMIN_SEED_PASSWORD, newPassword: 'AdminRotatedPass#2026' }),
    }),
  );
  expect(pwChangeRes.status).toBe(200);
  const rotatedCookie = firstCookie(pwChangeRes);

  expect((await dashboardRoute(new NextRequest('http://localhost:3000/api/admin/dashboard', { headers: { cookie: rotatedCookie } }))).status).toBe(200);
  expect((await auditLogRoute(new NextRequest('http://localhost:3000/api/admin/audit-log', { headers: { cookie: rotatedCookie } }))).status).toBe(200);
  expect((await dashboardRoute(new NextRequest('http://localhost:3000/api/admin/dashboard', { headers: { cookie } }))).status).toBe(401);
}

describe('S07 full end-to-end smoke flow (signUp -> upload -> process -> search -> cart -> admin)', () => {
  beforeEach(resetSmokeStores);

  it('executes the complete platform smoke journey while preserving all role & price invariants', async () => {
    const { cookie, partId } = await runMerchantSignUpAndUpload();
    await runCartAndAdminSmoke(cookie, partId);
  });
});
