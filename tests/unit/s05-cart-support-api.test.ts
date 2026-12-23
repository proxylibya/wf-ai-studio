import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { CatalogRepository } from '../../modules/catalogs/index';
import { PartRepository } from '../../modules/parts/index';
import { SupplierRepository } from '../../modules/suppliers/index';

void CatalogRepository;
void PartRepository;
void SupplierRepository;

const authMock = vi.hoisted(() => ({
  requireMerchantSession: vi.fn(),
}));

vi.mock('../../modules/auth/index', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../modules/auth/index')>();
  return { ...actual, requireMerchantSession: authMock.requireMerchantSession };
});

import { DELETE as deleteBookmarkRoute } from '../../app/api/bookmarks/[partId]/route';
import { GET as getBookmarksRoute, POST as postBookmarkRoute } from '../../app/api/bookmarks/route';
import { GET as getContactRoute, POST as postContactRoute } from '../../app/api/contact/route';

function seedActiveCatalogAndParts(count: number): { activeIds: string[]; deletedPartId: string } {
  const supId = crypto.randomUUID();
  const catActive = crypto.randomUUID();
  const catDeleted = crypto.randomUUID();
  const now = new Date('2026-12-15T12:00:00.000Z');

  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarSuppliers?.set(supId, { id: supId, name: 'الوفاق', mergedIntoId: null, headerFingerprints: [], phones: [], createdAt: now, updatedAt: now });
  globalThis.__wafarCatalogs?.set(catActive, {
    id: catActive, userId: 'merchant-1', supplierId: supId, supplierName: 'الوفاق', partsCount: count,
    status: 'completed', fileHash: 'ha', storedBytes: 'ka', originalFilename: 'active.xlsx',
    fileSizeBytes: 1024, fileType: 'Excel', issuedAt: now, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: now, processingError: null, deletedAt: null, createdAt: now, updatedAt: now,
  });
  globalThis.__wafarCatalogs?.set(catDeleted, {
    id: catDeleted, userId: 'merchant-1', supplierId: supId, supplierName: 'الوفاق', partsCount: 1,
    status: 'completed', fileHash: 'hd', storedBytes: 'kd', originalFilename: 'deleted.xlsx',
    fileSizeBytes: 1024, fileType: 'Excel', issuedAt: now, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: now, processingError: null, deletedAt: now, createdAt: now, updatedAt: now,
  });

  const activeIds: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = crypto.randomUUID();
    activeIds.push(id);
    globalThis.__wafarParts?.set(id, {
      id, catalogId: catActive, supplierId: supId,
      itemNumber: `P-${i}`, itemName: `فلتر زيت ${i}`, carModel: 'تويوتا',
      originalNumber: `OR-${i}`, type: 'أصلي', pricePrimary: '95.000',
      priceSecondaryAmount: null, priceSecondaryLabel: null,
      family: 'filters', familyPage: 1, rowNumber: i + 1, createdAt: now, updatedAt: now,
    });
  }
  const deletedPartId = crypto.randomUUID();
  globalThis.__wafarParts?.set(deletedPartId, {
    id: deletedPartId, catalogId: catDeleted, supplierId: supId,
    itemNumber: 'DEL-1', itemName: 'قطعة محذوفة', carModel: null,
    originalNumber: 'DEL-OR', type: 'عادي', pricePrimary: '10.000',
    priceSecondaryAmount: null, priceSecondaryLabel: null,
    family: 'filters', familyPage: 1, rowNumber: 1, createdAt: now, updatedAt: now,
  });
  return { activeIds, deletedPartId };
}

async function verifyFullCartAndRemoval(activeIds: string[]) {
  const overflowRes = await postBookmarkRoute(
    new NextRequest('http://localhost:3000/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify({ partId: activeIds[99] }),
    }),
  );
  expect(overflowRes.status).toBe(409);
  const overflowJson = (await overflowRes.json()) as { ok: false; error: { code: string; message: string } };
  expect(overflowJson.error.code).toBe('CART_FULL');
  expect(overflowJson.error.message).toBe('سلة المشتريات ممتلئة');

  const listRes = await getBookmarksRoute(new NextRequest('http://localhost:3000/api/bookmarks'));
  expect(listRes.status).toBe(200);
  const listJson = (await listRes.json()) as { ok: true; data: { count: number; items: Array<Record<string, unknown>> } };
  expect(listJson.data.count).toBe(99);
  const first = listJson.data.items[0];
  expect(first).toBeDefined();
  expect(first?.supplierName).toBe('الوفاق');
  expect('pricePrimary' in (first ?? {})).toBe(false);
  expect('quantity' in (first ?? {})).toBe(false);

  const targetId = activeIds[0] ?? '';
  const delRes = await deleteBookmarkRoute(
    new NextRequest(`http://localhost:3000/api/bookmarks/${targetId}`, { method: 'DELETE' }),
    { params: Promise.resolve({ partId: targetId }) },
  );
  expect(delRes.status).toBe(200);
  const delJson = (await delRes.json()) as { ok: true; data: { count: number } };
  expect(delJson.data.count).toBe(98);
}

describe('S05 Bookmarks API routes', () => {
  beforeEach(() => {
    globalThis.__wafarBookmarks?.clear();
    authMock.requireMerchantSession.mockReset();
  });

  it('rejects guest access to bookmarks endpoints with 401 UNAUTHORIZED', async () => {
    authMock.requireMerchantSession.mockResolvedValue({ ok: false, error: { code: 'UNAUTHORIZED', message: 'يرجى تسجيل الدخول' } });
    const getRes = await getBookmarksRoute(new NextRequest('http://localhost:3000/api/bookmarks'));
    expect(getRes.status).toBe(401);
    const postRes = await postBookmarkRoute(
      new NextRequest('http://localhost:3000/api/bookmarks', { method: 'POST', body: JSON.stringify({ partId: crypto.randomUUID() }) }),
    );
    expect(postRes.status).toBe(401);
  });

  it('adds/lists/removes merchant bookmarks without price fields and enforces 99 cap', async () => {
    const { activeIds, deletedPartId } = seedActiveCatalogAndParts(100);
    authMock.requireMerchantSession.mockResolvedValue({ ok: true, user: { id: 'merchant-1' } });
    const deletedTry = await postBookmarkRoute(
      new NextRequest('http://localhost:3000/api/bookmarks', { method: 'POST', body: JSON.stringify({ partId: deletedPartId }) }),
    );
    expect(deletedTry.status).toBe(404);
    for (let i = 0; i < 99; i += 1) {
      const addRes = await postBookmarkRoute(
        new NextRequest('http://localhost:3000/api/bookmarks', { method: 'POST', body: JSON.stringify({ partId: activeIds[i] }) }),
      );
      expect(addRes.status).toBe(200);
    }
    await verifyFullCartAndRemoval(activeIds);
  });
});

describe('S05 Contact API routes', () => {
  beforeEach(() => { globalThis.__wafarContactMessages?.clear(); });

  it('serves contact settings without email and validates +218 submissions', async () => {
    const getRes = await getContactRoute();
    expect(getRes.status).toBe(200);
    const getJson = (await getRes.json()) as { ok: true; data: Record<string, string> };
    expect(getJson.data.contactPhone).toBeTruthy();
    expect('email' in getJson.data).toBe(false);

    const postRes = await postContactRoute(
      new NextRequest('http://localhost:3000/api/contact', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.5' },
        body: JSON.stringify({
          name: 'محمد سالم', phone: '+218912345678', body: 'نرجو مراجعة كتالوج المورد الجديد.',
          website: '', formStartedAt: Date.now() - 3000,
        }),
      }),
    );
    expect(postRes.status).toBe(200);
    expect(globalThis.__wafarContactMessages?.size).toBe(1);
  });
});
