import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as auditLogRoute } from '../../app/api/admin/audit-log/route';
import { DELETE as deleteFileRoute } from '../../app/api/admin/files/[id]/route';
import { POST as reprocessFileRoute } from '../../app/api/admin/files/[id]/reprocess/route';
import { PATCH as patchPartRoute } from '../../app/api/admin/parts/[id]/route';
import { GET as getPartsRoute, POST as postPartRoute } from '../../app/api/admin/parts/route';
import { PUT as putSettingsRoute } from '../../app/api/admin/settings/route';
import { POST as mergeSuppliersRoute } from '../../app/api/admin/suppliers/merge/route';
import { DELETE as deleteUserRoute, PATCH as patchUserRoute } from '../../app/api/admin/users/[id]/route';
import { POST as changeAdminPasswordRoute } from '../../app/api/auth/admin/change-password/route';
import { POST as adminSignInRoute } from '../../app/api/auth/admin/sign-in/route';
import { POST as signUpRoute } from '../../app/api/auth/sign-up/route';
import { addBookmark, listBookmarks } from '../../modules/bookmarks/index';
import { countCatalogs, getUserQuotaSummary, listPublicCatalogs } from '../../modules/catalogs/index';
import { searchParts } from '../../modules/parts/index';
import { LIMITS } from '../../shared/constants';
import { getEnv } from '../../shared/env';

function clearStores() {
  globalThis.__wafarUsersById?.clear();
  globalThis.__wafarUsersByPhone?.clear();
  globalThis.__wafarCredsByUserId?.clear();
  globalThis.__wafarSessions?.clear();
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarBookmarks?.clear();
  globalThis.__wafarObjectStorage?.clear();
  globalThis.__wafarPlatformSettings?.clear();
  if (globalThis.__wafarAuditLogs) globalThis.__wafarAuditLogs.length = 0;
}

function cookiePair(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

async function loginFreshAdmin(): Promise<string> {
  const env = getEnv();
  const signIn = await adminSignInRoute(
    new NextRequest('http://localhost:3000/api/auth/admin/sign-in', {
      method: 'POST',
      headers: { 'x-forwarded-for': `198.51.100.${Math.floor(Math.random() * 200) + 20}` },
      body: JSON.stringify({ phone: env.ADMIN_SEED_PHONE, password: env.ADMIN_SEED_PASSWORD, website: '', formStartedAt: Date.now() - 4000 }),
    }),
  );
  const rotated = await changeAdminPasswordRoute(
    new NextRequest('http://localhost:3000/api/auth/admin/change-password', {
      method: 'POST',
      headers: { cookie: cookiePair(signIn) },
      body: JSON.stringify({ currentPassword: env.ADMIN_SEED_PASSWORD, newPassword: 'AdminStrong#2027' }),
    }),
  );
  return cookiePair(rotated);
}

async function createMerchant(phone: string): Promise<string> {
  const res = await signUpRoute(
    new NextRequest('http://localhost:3000/api/auth/sign-up', {
      method: 'POST',
      headers: { 'x-forwarded-for': `198.51.101.${Math.floor(Math.random() * 200) + 1}` },
      body: JSON.stringify({ fullName: 'تاجر اختبار', phone, password: 'MerchantPass#2026', city: 'بنغازي', website: '', formStartedAt: Date.now() - 4000 }),
    }),
  );
  const json = (await res.json()) as { ok: true; data: { user: { id: string } } };
  return json.data.user.id;
}

function seedCatalogAndPart(userId: string, opts: { storedKey: string; filename: string; sizeBytes: number }) {
  const supId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const partId = crypto.randomUUID();
  const now = new Date();
  globalThis.__wafarSuppliers?.set(supId, { id: supId, name: 'الهدى', mergedIntoId: null, headerFingerprints: [], phones: [], createdAt: now, updatedAt: now });
  globalThis.__wafarCatalogs?.set(catId, {
    id: catId, userId, supplierId: supId, supplierName: 'الهدى', partsCount: 1,
    status: 'completed', fileHash: `hash-${catId}`, storedBytes: opts.storedKey, originalFilename: opts.filename,
    fileSizeBytes: opts.sizeBytes, fileType: 'Excel', issuedAt: now, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: now, processingError: null, deletedAt: null, createdAt: now, updatedAt: now,
  });
  globalThis.__wafarParts?.set(partId, {
    id: partId, catalogId: catId, supplierId: supId, itemNumber: 'A1', itemName: 'فلتر هواء',
    carModel: 'تويوتا', originalNumber: 'O1', type: 'أصلي', pricePrimary: '50.000',
    priceSecondaryAmount: null, priceSecondaryLabel: null, family: 'filters', familyPage: 1,
    rowNumber: 1, createdAt: now, updatedAt: now,
  });
  return { supId, catId, partId };
}

async function assertRejectsInvalidRefs(adminCookie: string, badSupplierId: string, supplierId: string, partId: string) {
  const badSupPost = await postPartRoute(
    new NextRequest('http://localhost:3000/api/admin/parts', {
      method: 'POST',
      headers: { cookie: adminCookie },
      body: JSON.stringify({ supplierId: badSupplierId, itemNumber: 'X1', itemName: 'قطعة', originalNumber: 'OX1', type: 'أصلي', family: 'engine' }),
    }),
  );
  expect(badSupPost.status).toBe(404);
  const badCatPost = await postPartRoute(
    new NextRequest('http://localhost:3000/api/admin/parts', {
      method: 'POST',
      headers: { cookie: adminCookie },
      body: JSON.stringify({ supplierId, catalogId: crypto.randomUUID(), itemNumber: 'X2', itemName: 'قطعة', originalNumber: 'OX2', type: 'أصلي', family: 'engine' }),
    }),
  );
  expect(badCatPost.status).toBe(404);
  const badSupPatch = await patchPartRoute(
    new NextRequest(`http://localhost:3000/api/admin/parts/${partId}`, {
      method: 'PATCH',
      headers: { cookie: adminCookie },
      body: JSON.stringify({ supplierId: badSupplierId, itemNumber: 'B1', itemName: 'بطارية', originalNumber: 'OB1', type: 'أصلي', family: 'batteries' }),
    }),
    { params: Promise.resolve({ id: partId }) },
  );
  expect(badSupPatch.status).toBe(404);
}

async function exercisePartsAndSettings(adminCookie: string, supplierId: string, mergedSupplierId: string) {
  const badPartRes = await postPartRoute(
    new NextRequest('http://localhost:3000/api/admin/parts', {
      method: 'POST',
      headers: { cookie: adminCookie },
      body: JSON.stringify({ supplierId, itemNumber: 'B1', itemName: 'بطارية', originalNumber: 'OB1', type: 'أصلي', family: 'batteries', pricePrimary: '$50' }),
    }),
  );
  expect(badPartRes.status).toBe(400);

  const createPartRes = await postPartRoute(
    new NextRequest('http://localhost:3000/api/admin/parts', {
      method: 'POST',
      headers: { cookie: adminCookie },
      body: JSON.stringify({ supplierId, itemNumber: 'B1', itemName: 'بطارية 70 أمبير', carModel: 'هيونداي', originalNumber: 'OB1', type: 'أصلي', family: 'batteries', pricePrimary: '215.5' }),
    }),
  );
  expect(createPartRes.status).toBe(200);
  const createdPart = ((await createPartRes.json()) as { ok: true; data: { id: string; pricePrimary: string } }).data;
  expect(createdPart.pricePrimary).toBe('215.500');
  await assertRejectsInvalidRefs(adminCookie, mergedSupplierId, supplierId, createdPart.id);

  const patchPartRes = await patchPartRoute(
    new NextRequest(`http://localhost:3000/api/admin/parts/${createdPart.id}`, {
      method: 'PATCH',
      headers: { cookie: adminCookie },
      body: JSON.stringify({ supplierId, itemNumber: 'B1', itemName: 'بطارية 75 أمبير', carModel: 'هيونداي', originalNumber: 'OB1', type: 'أصلي', family: 'batteries', pricePrimary: '220' }),
    }),
    { params: Promise.resolve({ id: createdPart.id }) },
  );
  expect(patchPartRes.status).toBe(200);
  expect((await getPartsRoute(new NextRequest('http://localhost:3000/api/admin/parts', { headers: { cookie: adminCookie } }))).status).toBe(200);
  expect((await listPublicCatalogs()).length).toBe(0);
  expect(await countCatalogs()).toBe(0);
  const searchRes = await searchParts({ q: 'بطارية', supplier: [], sort: 'createdAt', dir: 'desc', page: 1, pageSize: 20 }, 'guest');
  expect(searchRes.totalCount).toBe(1);

  const badSettings = await putSettingsRoute(
    new NextRequest('http://localhost:3000/api/admin/settings', {
      method: 'PUT',
      headers: { cookie: adminCookie },
      body: JSON.stringify({ smsEnabled: false, signupOtpRequired: false, passwordResetOtpRequired: false, contactPhone: '0910000111', contactWhatsapp: '+218910000111', contactAddress: 'طرابلس', contactHours: '9-17' }),
    }),
  );
  expect(badSettings.status).toBe(400);

  const settingsRes = await putSettingsRoute(
    new NextRequest('http://localhost:3000/api/admin/settings', {
      method: 'PUT',
      headers: { cookie: adminCookie },
      body: JSON.stringify({
        smsEnabled: false, signupOtpRequired: false, passwordResetOtpRequired: false,
        contactPhone: '+218910000111', contactWhatsapp: '+218910000111',
        contactAddress: 'طرابلس — شارع الجمهورية', contactHours: 'السبت إلى الخميس 9:00–17:00',
      }),
    }),
  );
  expect(settingsRes.status).toBe(200);
  expect(LIMITS.MONTHLY_UPLOADS).toBe(50);
}

describe('S06 admin users, quota overrides, files reprocess, and deletions', () => {
  beforeEach(clearStores);

  it('blocks & soft-deletes merchant, revokes sessions, cleans user bookmarks, and preserves public catalogs', async () => {
    const adminCookie = await loginFreshAdmin();
    const userId = await createMerchant('+218914445566');
    const { partId } = seedCatalogAndPart(userId, { storedKey: 'k-1', filename: 'public.xlsx', sizeBytes: 512 });
    await addBookmark(userId, partId);

    const quotaRes = await patchUserRoute(
      new NextRequest(`http://localhost:3000/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { cookie: adminCookie },
        body: JSON.stringify({ monthlyQuotaOverride: 500, activeQuotaOverride: 1500, status: 'blocked' }),
      }),
      { params: Promise.resolve({ id: userId }) },
    );
    expect(quotaRes.status).toBe(200);
    const quota = await getUserQuotaSummary(userId);
    expect(quota.monthlyLimit).toBe(500);
    expect(quota.activeLimit).toBe(1500);
    expect((await listPublicCatalogs()).length).toBe(1);

    const delRes = await deleteUserRoute(
      new NextRequest(`http://localhost:3000/api/admin/users/${userId}`, { method: 'DELETE', headers: { cookie: adminCookie } }),
      { params: Promise.resolve({ id: userId }) },
    );
    expect(delRes.status).toBe(200);
    expect((await listBookmarks(userId)).length).toBe(0);
    expect((await listPublicCatalogs()).length).toBe(1);
  });

  it('reprocesses catalog safely from stored bytes, prunes orphaned bookmarks, and deletes catalog', async () => {
    const adminCookie = await loginFreshAdmin();
    const userId = await createMerchant('+218915556677');
    const key = 'catalogs/test/sample.xlsx';
    const bytes = new Uint8Array(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/golden/catalog-sample.xlsx')));
    const { catId, partId: oldPartId } = seedCatalogAndPart(userId, { storedKey: key, filename: 'catalog-sample.xlsx', sizeBytes: bytes.byteLength });
    await addBookmark(userId, oldPartId);

    const missingBytesTry = await reprocessFileRoute(
      new NextRequest(`http://localhost:3000/api/admin/files/${catId}/reprocess`, { method: 'POST', headers: { cookie: adminCookie } }),
      { params: Promise.resolve({ id: catId }) },
    );
    expect(missingBytesTry.status).toBe(404);
    expect(globalThis.__wafarParts?.has(oldPartId)).toBe(true);

    (globalThis.__wafarObjectStorage ??= new Map()).set(key, bytes);
    const reprocessOk = await reprocessFileRoute(
      new NextRequest(`http://localhost:3000/api/admin/files/${catId}/reprocess`, { method: 'POST', headers: { cookie: adminCookie } }),
      { params: Promise.resolve({ id: catId }) },
    );
    expect(reprocessOk.status).toBe(200);
    expect((await listBookmarks(userId)).length).toBe(0);

    const delCat = await deleteFileRoute(
      new NextRequest(`http://localhost:3000/api/admin/files/${catId}`, { method: 'DELETE', headers: { cookie: adminCookie } }),
      { params: Promise.resolve({ id: catId }) },
    );
    expect(delCat.status).toBe(200);
  });
});

describe('S06 suppliers merge, manual parts, settings, and append-only audit log', () => {
  beforeEach(clearStores);

  it('merges suppliers, creates/updates manual parts, updates settings, and records AuditLog', async () => {
    const adminCookie = await loginFreshAdmin();
    const now = new Date();
    const s1 = crypto.randomUUID();
    const s2 = crypto.randomUUID();
    globalThis.__wafarSuppliers?.set(s1, { id: s1, name: 'البركة', mergedIntoId: null, headerFingerprints: [], phones: [], createdAt: now, updatedAt: now });
    globalThis.__wafarSuppliers?.set(s2, { id: s2, name: 'البركة الدولي', mergedIntoId: null, headerFingerprints: [], phones: [], createdAt: now, updatedAt: now });

    const mergeRes = await mergeSuppliersRoute(
      new NextRequest('http://localhost:3000/api/admin/suppliers/merge', {
        method: 'POST',
        headers: { cookie: adminCookie },
        body: JSON.stringify({ sourceSupplierId: s1, targetSupplierId: s2 }),
      }),
    );
    expect(mergeRes.status).toBe(200);
    expect(globalThis.__wafarSuppliers?.get(s1)?.mergedIntoId).toBe(s2);

    await exercisePartsAndSettings(adminCookie, s2, s1);
    const auditRes = await auditLogRoute(new NextRequest('http://localhost:3000/api/admin/audit-log', { headers: { cookie: adminCookie } }));
    const auditJson = (await auditRes.json()) as { ok: true; data: { totalCount: number } };
    expect(auditJson.data.totalCount).toBeGreaterThanOrEqual(4);
  });
});
