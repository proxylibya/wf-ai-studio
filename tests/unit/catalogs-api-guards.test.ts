import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { guardMerchantCatalogAction, toCatalogItemDto } from '../../app/api/catalogs/_dto';
import {
  SESSION_COOKIE_NAMES,
  issueSession,
  requireMerchantSession,
} from '../../modules/auth/index';
import { CatalogRepository } from '../../modules/catalogs/index';
import { createUser } from '../../modules/users/index';

async function verifyCatalogMemoryLifecycle(): Promise<void> {
  const repo = new CatalogRepository();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const userId = crypto.randomUUID();
  const inserted = await repo.insertCatalogWithTask({
    userId,
    fileHash: crypto.randomUUID().replace(/-/g, '').padEnd(64, 'a'),
    storedBytes: `catalogs/${userId}/test.pdf`,
    originalFilename: 'test.pdf',
    fileSizeBytes: 2048,
    fileType: 'PDF',
  });
  expect(inserted.catalog.status).toBe('uploaded');
  const claimed = await repo.claimNextPendingTask();
  expect(claimed?.catalogId).toBe(inserted.catalog.id);
  await repo.markCatalogProcessing(inserted.catalog.id);
  const processing = await repo.findByIdForUser(inserted.catalog.id, userId);
  expect(processing?.status).toBe('processing');
  await repo.completeExtractionTask(inserted.task.id, inserted.catalog.id, {
    supplierId: null,
    issuedAt: null,
    firstPageMetadataIncomplete: false,
  });
  const fetched = await repo.findByIdForUser(inserted.catalog.id, userId);
  expect(fetched?.status).toBe('completed');
  expect(await repo.countAllActive()).toBeGreaterThanOrEqual(1);
  const dto = toCatalogItemDto(fetched ?? inserted.catalog);
  expect(dto.originalFilename).toBe('test.pdf');
  expect('storedBytes' in dto).toBe(false);
  expect('fileHash' in dto).toBe(false);
}

describe('catalogs R6 guards & memory repository fallback', () => {
  it('enforces requireMerchantSession and same-origin UUID catalog action guard', async () => {
    const guestGuard = await requireMerchantSession(null);
    expect(guestGuard.ok).toBe(false);
    if (!guestGuard.ok) expect(guestGuard.error.code).toBe('UNAUTHORIZED');

    const merchant = await createUser({
      fullName: 'تاجر اختبار',
      phone: '+218911234999',
      city: 'طرابلس',
      role: 'merchant',
    });
    const issued = await issueSession(merchant.id, 'merchant');
    const cookieHeader = `${SESSION_COOKIE_NAMES.merchant}=${encodeURIComponent(issued.token)}`;
    const validGuard = await requireMerchantSession(cookieHeader);
    expect(validGuard.ok).toBe(true);

    const crossOriginReq = new NextRequest('http://localhost:3000/api/catalogs/bad', {
      method: 'DELETE',
      headers: { host: 'localhost:3000', origin: 'https://evil.example', cookie: cookieHeader },
    });
    const originRes = await guardMerchantCatalogAction(crossOriginReq, {
      params: Promise.resolve({ id: crypto.randomUUID() }),
    });
    expect(originRes.ok).toBe(false);
    if (!originRes.ok) expect(originRes.response.status).toBe(403);

    const invalidIdReq = new NextRequest('http://localhost:3000/api/catalogs/not-uuid', {
      method: 'DELETE',
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000', cookie: cookieHeader },
    });
    const idRes = await guardMerchantCatalogAction(invalidIdReq, {
      params: Promise.resolve({ id: 'not-uuid' }),
    });
    expect(idRes.ok).toBe(false);
    if (!idRes.ok) expect(idRes.response.status).toBe(400);
  });

  it('persists catalog lifecycle in memory fallback and maps DTO cleanly', verifyCatalogMemoryLifecycle);
});
