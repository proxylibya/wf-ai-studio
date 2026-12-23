import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { CatalogRecord } from '../../modules/catalogs/index';
import type { PartRecord } from '../../modules/parts/index';
import type { SupplierRecord } from '../../modules/suppliers/index';
import type { UserAccessRecord } from '../../modules/users/index';

const authMock = vi.hoisted(() => ({
  requireMerchantSession: vi.fn(),
}));

vi.mock('../../modules/auth/index', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../modules/auth/index')>();
  return { ...actual, requireMerchantSession: authMock.requireMerchantSession };
});

import { GET as getHome } from '../../app/api/home/route';
import { GET as getPublicCatalogs } from '../../app/api/catalogs/public/route';
import { GET as getPartsSearch } from '../../app/api/parts/search/route';

function resetInMemoryStores() {
  globalThis.__wafarParts?.clear();
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarSearchStats?.clear();
  globalThis.__wafarUsersById?.clear();
}

function seedFixtureData() {
  const supA = crypto.randomUUID();
  const supB = crypto.randomUUID();
  const catDone = crypto.randomUUID();
  const catFailed = crypto.randomUUID();
  const now = new Date('2026-12-15T10:00:00.000Z');

  globalThis.__wafarUsersById?.set('u1', { id: 'u1', fullName: 'تاجر نشط', phone: '+218911111111', city: 'طرابلس', shopName: null, role: 'merchant', status: 'active', deletedAt: null });
  globalThis.__wafarUsersById?.set('u2', { id: 'u2', fullName: 'تاجر محظور', phone: '+218912222222', city: 'بنغازي', shopName: null, role: 'merchant', status: 'blocked', deletedAt: null });
  globalThis.__wafarSuppliers?.set(supA, { id: supA, name: 'المدار', mergedIntoId: null, headerFingerprints: [], phones: [], createdAt: now, updatedAt: now });
  globalThis.__wafarSuppliers?.set(supB, { id: supB, name: 'النخبة', mergedIntoId: null, headerFingerprints: [], phones: [], createdAt: now, updatedAt: now });

  globalThis.__wafarCatalogs?.set(catDone, {
    id: catDone, userId: 'u1', supplierId: supA, supplierName: 'المدار', partsCount: 3,
    status: 'completed', fileHash: 'h1', storedBytes: 'k1', originalFilename: 'almadar.xlsx',
    fileSizeBytes: 1024, fileType: 'Excel', issuedAt: now, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: now, processingError: null, deletedAt: null, createdAt: now, updatedAt: now,
  });
  globalThis.__wafarCatalogs?.set(catFailed, {
    id: catFailed, userId: 'u1', supplierId: supB, supplierName: 'النخبة', partsCount: 0,
    status: 'failed', fileHash: 'h2', storedBytes: 'k2', originalFilename: 'failed.pdf',
    fileSizeBytes: 1024, fileType: 'PDF', issuedAt: null, firstPageMetadataIncomplete: true,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: now, processingError: 'خطأ', deletedAt: null, createdAt: now, updatedAt: now,
  });

  const rows: PartRecord[] = [
    {
      id: crypto.randomUUID(), catalogId: catDone, supplierId: supA,
      itemNumber: 'NS-4410', itemName: 'طرمبات بنزين', carModel: 'نيسان صني',
      originalNumber: '565002W300', type: 'كوري', pricePrimary: '420.000',
      priceSecondaryAmount: '450.000', priceSecondaryLabel: 'قطعة',
      family: 'engine', familyPage: 1, rowNumber: 1, createdAt: now, updatedAt: now,
    },
    {
      id: crypto.randomUUID(), catalogId: catDone, supplierId: supB,
      itemNumber: 'NB-4410', itemName: 'طرمبة بنزين', carModel: 'نيسان صني',
      originalNumber: '565002W300', type: 'صيني', pricePrimary: '310.000',
      priceSecondaryAmount: null, priceSecondaryLabel: null,
      family: 'engine', familyPage: 1, rowNumber: 2, createdAt: now, updatedAt: now,
    },
    {
      id: crypto.randomUUID(), catalogId: catDone, supplierId: supA,
      itemNumber: 'BR-100', itemName: 'فحمات فرامل أمامية', carModel: 'تويوتا كورولا',
      originalNumber: '04465-02220', type: 'أصلي', pricePrimary: null,
      priceSecondaryAmount: null, priceSecondaryLabel: null,
      family: 'brakes', familyPage: 1, rowNumber: 3, createdAt: now, updatedAt: now,
    },
  ];
  const inactiveRow: PartRecord = {
    id: crypto.randomUUID(), catalogId: catFailed, supplierId: supB,
    itemNumber: 'FAIL-1', itemName: 'قطعة من ملف فاشل', carModel: null,
    originalNumber: 'FAIL-001', type: 'صيني', pricePrimary: '10.000',
    priceSecondaryAmount: null, priceSecondaryLabel: null,
    family: 'filters', familyPage: 1, rowNumber: 1, createdAt: now, updatedAt: now,
  };
  for (const row of [...rows, inactiveRow]) globalThis.__wafarParts?.set(row.id, row);
  return { supA, supB, catDone };
}

describe('S04 search, price gate, public catalogs, and home stats', () => {
  beforeEach(() => {
    resetInMemoryStores();
    authMock.requireMerchantSession.mockReset();
  });

  it('strips all price fields and ignores price filters/sort for guest requests', async () => {
    seedFixtureData();
    authMock.requireMerchantSession.mockResolvedValue({ ok: false, error: { code: 'UNAUTHORIZED', message: 'unauth' } });

    const req = new NextRequest('http://localhost:3000/api/parts/search?minPrice=100&maxPrice=500&sort=pricePrimary');
    const res = await getPartsSearch(req);
    const bodyText = await res.text();
    const json = JSON.parse(bodyText);

    expect(res.status).toBe(200);
    expect(json.data.viewer).toBe('guest');
    expect(json.data.totalCount).toBe(3);
    expect(bodyText).not.toContain('pricePrimary');
    expect(bodyText).not.toContain('priceSecondaryAmount');
    expect(bodyText).not.toContain('420.000');
  });

  it('returns prices, Arabic stem matches, partial originalNumber, and separate supplier rows for merchants', async () => {
    const { supA, supB } = seedFixtureData();
    authMock.requireMerchantSession.mockResolvedValue({ ok: true, user: { id: 'u1' } });

    const res = await getPartsSearch(
      new NextRequest(`http://localhost:3000/api/parts/search?q=طرمبة&supplier=${supA}&supplier=${supB}&minPrice=300`),
    );
    const json = await res.json();
    expect(json.data.viewer).toBe('merchant');
    expect(json.data.totalCount).toBe(2);
    expect(json.data.items.map((i: { supplierName: string }) => i.supplierName).sort()).toEqual(['المدار', 'النخبة']);

    const partialRes = await getPartsSearch(new NextRequest('http://localhost:3000/api/parts/search?q=565002'));
    const partialJson = await partialRes.json();
    expect(partialJson.data.totalCount).toBe(2);
  });

  it('exposes only completed catalogs and real home stats including SearchStat increments', async () => {
    seedFixtureData();
    authMock.requireMerchantSession.mockResolvedValue({ ok: false, error: { code: 'UNAUTHORIZED', message: 'unauth' } });

    await getPartsSearch(new NextRequest('http://localhost:3000/api/parts/search?q=فرامل'));
    const [catalogsRes, homeRes] = await Promise.all([getPublicCatalogs(), getHome()]);
    const catalogsJson = await catalogsRes.json();
    const homeJson = await homeRes.json();

    expect(catalogsJson.data.totalCount).toBe(1);
    expect(catalogsJson.data.items[0].originalFilename).toBe('almadar.xlsx');
    expect(homeJson.data.stats).toEqual({
      usersCount: 1,
      catalogsCount: 1,
      partsCount: 3,
      searchesCount: 1,
    });
    const engineFam = homeJson.data.families.find((f: { key: string }) => f.key === 'engine');
    const brakesFam = homeJson.data.families.find((f: { key: string }) => f.key === 'brakes');
    expect(engineFam.count).toBe(2);
    expect(brakesFam.count).toBe(1);
  });
});
