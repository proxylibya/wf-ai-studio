import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as adminUsersGet } from '../../app/api/admin/users/route';
import { GET as bookmarksGet } from '../../app/api/bookmarks/route';
import { GET as catalogsGet } from '../../app/api/catalogs/route';
import { GET as partsSearchGet } from '../../app/api/parts/search/route';
import { issueSession, SESSION_COOKIE_NAMES } from '../../modules/auth/index';
import { addBookmark, BookmarkRepository, listBookmarks } from '../../modules/bookmarks/index';
import {
  CatalogRepository,
  getUserQuotaSummary,
  listPublicCatalogs,
  purgeExpiredCatalogs,
} from '../../modules/catalogs/index';
import { PartRepository, searchParts } from '../../modules/parts/index';
import { SupplierRepository } from '../../modules/suppliers/index';
import { createUser } from '../../modules/users/index';

void BookmarkRepository;
void CatalogRepository;
void PartRepository;
void SupplierRepository;

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function resetAllStores() {
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarBookmarks?.clear();
  globalThis.__wafarUsersById?.clear();
  globalThis.__wafarUsersByPhone?.clear();
  globalThis.__wafarSessions?.clear();
}

function seedRetentionScenario(now: Date) {
  const supId = crypto.randomUUID();
  const expiredId = crypto.randomUUID();
  const freshId = crypto.randomUUID();
  const manualId = crypto.randomUUID();
  const expiredPartId = crypto.randomUUID();
  const freshPartId = crypto.randomUUID();
  const oldDate = new Date(now.getTime() - 91 * 24 * 60 * 60 * 1000);
  const freshDate = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);

  globalThis.__wafarSuppliers?.set(supId, {
    id: supId, name: 'المتحدة', mergedIntoId: null, headerFingerprints: [], phones: [], createdAt: oldDate, updatedAt: oldDate,
  });
  globalThis.__wafarCatalogs?.set(expiredId, {
    id: expiredId, userId: 'merchant-r13', supplierId: supId, supplierName: 'المتحدة', partsCount: 1,
    status: 'completed', fileHash: 'hash-old-91', storedBytes: 'old-key', originalFilename: 'old.xlsx',
    fileSizeBytes: 1024, fileType: 'Excel', issuedAt: oldDate, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: oldDate, processingError: null, deletedAt: null, createdAt: oldDate, updatedAt: oldDate,
  });
  globalThis.__wafarCatalogs?.set(freshId, {
    id: freshId, userId: 'merchant-r13', supplierId: supId, supplierName: 'المتحدة', partsCount: 1,
    status: 'completed', fileHash: 'hash-fresh-10', storedBytes: 'fresh-key', originalFilename: 'fresh.xlsx',
    fileSizeBytes: 1024, fileType: 'Excel', issuedAt: freshDate, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: freshDate, processingError: null, deletedAt: null, createdAt: freshDate, updatedAt: freshDate,
  });
  globalThis.__wafarCatalogs?.set(manualId, {
    id: manualId, userId: 'admin-1', supplierId: supId, supplierName: 'المتحدة', partsCount: 0,
    status: 'completed', fileHash: 'manual-admin-catalog', storedBytes: 'manual://admin', originalFilename: 'يدوي',
    fileSizeBytes: 0, fileType: 'Excel', issuedAt: null, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: oldDate, processingError: null, deletedAt: null, createdAt: oldDate, updatedAt: oldDate,
  });
  globalThis.__wafarParts?.set(expiredPartId, {
    id: expiredPartId, catalogId: expiredId, supplierId: supId, itemNumber: 'OLD-1',
    itemName: 'فلتر هواء قديم', carModel: 'تويوتا', originalNumber: '9911', type: 'أصلي',
    pricePrimary: '45.000', priceSecondaryAmount: null, priceSecondaryLabel: null,
    family: 'filters', familyPage: 1, rowNumber: 1, createdAt: oldDate, updatedAt: oldDate,
  });
  globalThis.__wafarParts?.set(freshPartId, {
    id: freshPartId, catalogId: freshId, supplierId: supId, itemNumber: 'NEW-1',
    itemName: 'فلتر زيت جديد', carModel: 'تويوتا', originalNumber: '9922', type: 'أصلي',
    pricePrimary: '55.000', priceSecondaryAmount: null, priceSecondaryLabel: null,
    family: 'filters', familyPage: 1, rowNumber: 1, createdAt: freshDate, updatedAt: freshDate,
  });
  return { expiredId, freshId, manualId, expiredPartId, freshPartId };
}

describe('S07 F13 90-day retention execution', () => {
  beforeEach(resetAllStores);

  it('soft-deletes >90d catalogs, unindexes search, prunes bookmarks, keeps manual & monthly count', async () => {
    const now = new Date('2026-12-17T12:00:00.000Z');
    const seeded = seedRetentionScenario(now);
    await addBookmark('merchant-r13', seeded.expiredPartId);
    await addBookmark('merchant-r13', seeded.freshPartId);
    expect((await getUserQuotaSummary('merchant-r13')).activeUsed).toBe(2);

    const outcome = await purgeExpiredCatalogs({ now });
    expect(outcome.deletedCount).toBe(1);
    expect(outcome.deletedIds).toEqual([seeded.expiredId]);
    expect(globalThis.__wafarCatalogs?.get(seeded.manualId)?.deletedAt).toBeNull();
    expect(globalThis.__wafarCatalogs?.get(seeded.freshId)?.deletedAt).toBeNull();
    expect((await listPublicCatalogs()).map((c) => c.id)).toEqual([seeded.freshId]);
    expect((await searchParts({ q: 'فلتر', supplier: [], sort: 'createdAt', dir: 'desc', page: 1, pageSize: 20 }, 'guest')).items.map((p) => p.id)).toEqual([seeded.freshPartId]);
    expect((await listBookmarks('merchant-r13')).map((b) => b.partId)).toEqual([seeded.freshPartId]);
    expect((await getUserQuotaSummary('merchant-r13')).activeUsed).toBe(1);
  });
});

describe('S07 quality standards and 5 security gates', () => {
  beforeEach(resetAllStores);

  it('enforces zero Arabic diacritics in UI code and logical directional CSS classes', () => {
    const diacriticRe = /[\u064B-\u0652\u0670]/;
    const physicalCssRe = /(?:^|[\s"`])(ml-|mr-|pl-|pr-|left-|right-|border-l(?:-|$)|border-r(?:-|$)|rounded-l(?:-|$)|rounded-r(?:-|$)|text-left|text-right)/;
    for (const dir of ['app', 'components', 'hooks', 'lib']) {
      for (const file of walkFiles(path.join(process.cwd(), dir))) {
        const text = fs.readFileSync(file, 'utf8');
        expect(diacriticRe.test(text), `Diacritic found in ${file}`).toBe(false);
        if (dir === 'app' || dir === 'components') {
          expect(physicalCssRe.test(text), `Physical CSS class found in ${file}`).toBe(false);
        }
      }
    }
  });

  it('verifies guest price omission, cart denial, catalog route guard, and admin scope isolation', async () => {
    seedRetentionScenario(new Date('2026-12-17T12:00:00.000Z'));
    const guestSearch = await partsSearchGet(new NextRequest('http://localhost:3000/api/parts/search?q=فلتر&minPrice=1&sort=pricePrimary'));
    const guestJson = (await guestSearch.json()) as { ok: boolean; data: { viewer: string; items: Record<string, unknown>[] } };
    expect(guestJson.ok).toBe(true);
    expect(guestJson.data.viewer).toBe('guest');
    expect(guestJson.data.items.length).toBeGreaterThan(0);
    for (const row of guestJson.data.items) {
      expect('pricePrimary' in row).toBe(false);
      expect('priceSecondaryAmount' in row).toBe(false);
    }
    expect((await bookmarksGet(new NextRequest('http://localhost:3000/api/bookmarks'))).status).toBe(401);
    expect((await catalogsGet(new NextRequest('http://localhost:3000/api/catalogs'))).status).toBe(401);

    const merchant = await createUser({ fullName: 'تاجر', phone: '+218915551122', city: 'طرابلس', shopName: null, role: 'merchant' });
    const session = await issueSession(merchant.id, 'merchant');
    const adminAttempt = await adminUsersGet(
      new NextRequest('http://localhost:3000/api/admin/users', {
        headers: { cookie: `${SESSION_COOKIE_NAMES.merchant}=${session.token}` },
      }),
    );
    expect(adminAttempt.status).toBe(401);
  });
});
