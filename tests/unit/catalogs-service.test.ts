import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMITS } from '../../shared/constants';

const state = vi.hoisted(() => ({
  overrides: { monthlyQuotaOverride: null as number | null, activeQuotaOverride: null as number | null },
  catalogs: new Map<string, {
    id: string;
    userId: string;
    supplierId: string | null;
    supplierName: string | null;
    partsCount: number;
    status: 'uploaded' | 'processing' | 'completed' | 'failed';
    fileHash: string;
    storedBytes: string;
    originalFilename: string;
    fileSizeBytes: number;
    fileType: 'Excel' | 'PDF' | 'Word';
    issuedAt: Date | null;
    firstPageMetadataIncomplete: boolean;
    headerFingerprint: string | null;
    headerPhones: string[];
    supplierSource: null;
    issuedAtSource: null;
    supplierWarning: string | null;
    uploadedAt: Date;
    processingError: string | null;
    deletedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>(),
  tasks: new Map<string, { id: string; catalogId: string; status: 'pending' | 'running' | 'succeeded' | 'failed'; createdAt: Date; updatedAt: Date }>(),
  storedObjects: new Map<string, Uint8Array>(),
}));

vi.mock('../../modules/users/index', () => ({
  getQuotaOverrides: vi.fn(async () => state.overrides),
  getUserAccessById: vi.fn(async () => null),
  getUserAccessByPhone: vi.fn(async () => null),
  createUser: vi.fn(),
  countUsers: vi.fn(async () => 0),
}));

import {
  CatalogRepository,
  checkQuota,
  claimAndProcessPendingCatalogTask,
  listMyCatalogs,
  retryMyCatalog,
  softDeleteMyCatalog,
  uploadCatalog,
  validateUploadFile,
  type CatalogStorage,
} from '../../modules/catalogs/index';

function makeMockStorage(): CatalogStorage {
  return {
    async putObject(key, bytes) { state.storedObjects.set(key, new Uint8Array(bytes)); },
    async hasObject(key) { return state.storedObjects.has(key); },
    async getObject(key) { return state.storedObjects.get(key) ?? null; },
    async deleteObject(key) { state.storedObjects.delete(key); },
  };
}

function attachReadSpies(repo: CatalogRepository) {
  vi.spyOn(repo, 'findActiveByHash').mockImplementation(async (hash) => {
    for (const c of state.catalogs.values()) if (c.fileHash === hash && c.deletedAt === null) return c;
    return null;
  });
  vi.spyOn(repo, 'countMonthlyUploads').mockImplementation(async (userId) => {
    return [...state.catalogs.values()].filter((c) => c.userId === userId).length;
  });
  vi.spyOn(repo, 'countActiveCatalogs').mockImplementation(async (userId) => {
    return [...state.catalogs.values()].filter((c) => c.userId === userId && c.deletedAt === null).length;
  });
  vi.spyOn(repo, 'findByIdForUser').mockImplementation(async (id, userId) => {
    const c = state.catalogs.get(id);
    return c && c.userId === userId && c.deletedAt === null ? c : null;
  });
  vi.spyOn(repo, 'listByUser').mockImplementation(async (userId) => {
    return [...state.catalogs.values()].filter((c) => c.userId === userId && c.deletedAt === null);
  });
  vi.spyOn(repo, 'hasActiveTask').mockImplementation(async (catId) => {
    return [...state.tasks.values()].some((t) => t.catalogId === catId && (t.status === 'pending' || t.status === 'running'));
  });
}

function attachTaskWriteSpies(repo: CatalogRepository) {
  vi.spyOn(repo, 'claimNextPendingTask').mockImplementation(async () => {
    const t = [...state.tasks.values()].find((row) => row.status === 'pending');
    if (!t) return null;
    const running = { ...t, status: 'running' as const };
    state.tasks.set(t.id, running);
    return running;
  });
  vi.spyOn(repo, 'findById').mockImplementation(async (id) => {
    const c = state.catalogs.get(id);
    return c && c.deletedAt === null ? c : null;
  });
  vi.spyOn(repo, 'markCatalogProcessing').mockImplementation(async (catId) => {
    const c = state.catalogs.get(catId);
    if (c) state.catalogs.set(catId, { ...c, status: 'processing' });
  });
  vi.spyOn(repo, 'completeExtractionTask').mockImplementation(async (taskId, catId, meta) => {
    const t = state.tasks.get(taskId);
    if (t) state.tasks.set(taskId, { ...t, status: 'succeeded' });
    const c = state.catalogs.get(catId);
    if (c) {
      state.catalogs.set(catId, {
        ...c,
        status: 'completed',
        supplierId: meta.supplierId,
        issuedAt: meta.issuedAt,
        firstPageMetadataIncomplete: meta.firstPageMetadataIncomplete,
        processingError: null,
      });
    }
  });
  vi.spyOn(repo, 'markTaskFailed').mockImplementation(async (taskId, catId, msg, incomplete) => {
    const t = state.tasks.get(taskId);
    if (t) state.tasks.set(taskId, { ...t, status: 'failed' });
    const c = state.catalogs.get(catId);
    if (c) {
      state.catalogs.set(catId, {
        ...c,
        status: 'failed',
        processingError: msg,
        firstPageMetadataIncomplete: incomplete ?? c.firstPageMetadataIncomplete,
      });
    }
  });
}

function attachWriteSpies(repo: CatalogRepository) {
  vi.spyOn(repo, 'insertCatalogWithTask').mockImplementation(async (input) => {
    const now = new Date();
    const id = `cat-${state.catalogs.size + 1}`;
    const catalog = {
      id, userId: input.userId, supplierId: null, supplierName: null, partsCount: 0,
      status: 'uploaded' as const, fileHash: input.fileHash, storedBytes: input.storedBytes,
      originalFilename: input.originalFilename, fileSizeBytes: input.fileSizeBytes,
      fileType: input.fileType, issuedAt: null, firstPageMetadataIncomplete: false,
      headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
      uploadedAt: now, processingError: null, deletedAt: null, createdAt: now, updatedAt: now,
    };
    const task = { id: `task-${state.tasks.size + 1}`, catalogId: id, status: 'pending' as const, createdAt: now, updatedAt: now };
    state.catalogs.set(id, catalog);
    state.tasks.set(task.id, task);
    return { catalog, task };
  });
  vi.spyOn(repo, 'softDelete').mockImplementation(async (id, userId) => {
    const c = state.catalogs.get(id);
    if (!c || c.userId !== userId || c.deletedAt !== null) return null;
    const updated = { ...c, deletedAt: new Date() };
    state.catalogs.set(id, updated);
    return updated;
  });
  vi.spyOn(repo, 'scheduleRetry').mockImplementation(async (id, userId) => {
    const c = state.catalogs.get(id);
    if (!c || c.userId !== userId || c.status !== 'failed') return null;
    state.catalogs.set(id, { ...c, status: 'uploaded', processingError: null });
    const task = { id: `task-${state.tasks.size + 1}`, catalogId: id, status: 'pending' as const, createdAt: new Date(), updatedAt: new Date() };
    state.tasks.set(task.id, task);
    return task;
  });
  attachTaskWriteSpies(repo);
}

function makeMockRepo(): CatalogRepository {
  const repo = new CatalogRepository();
  attachReadSpies(repo);
  attachWriteSpies(repo);
  return repo;
}

beforeEach(() => {
  state.overrides = { monthlyQuotaOverride: null, activeQuotaOverride: null };
  state.catalogs.clear();
  state.tasks.clear();
  state.storedObjects.clear();
});

describe('catalogs F04, F05 & F10 service rules', () => {
  it('uploads golden fixtures, rejects duplicates with original date, and completes F05 extraction', async () => {
    const repo = makeMockRepo();
    const storage = makeMockStorage();
    const bytes = new Uint8Array(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/golden/catalog-sample.xlsx')));
    const first = await uploadCatalog({ userId: 'u1', filename: 'catalog-sample.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes }, { repo, storage });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.catalog.status).toBe('uploaded');
      expect(first.task.status).toBe('pending');
      expect(await claimAndProcessPendingCatalogTask(repo, storage)).toBe(true);
      const after = (await listMyCatalogs('u1', repo)).items.find((c) => c.id === first.catalog.id);
      expect(after?.status).toBe('completed');
      expect(after?.supplierName).toBe('النور لقطع الغيار');
      expect(after?.partsCount).toBe(2);
      expect(first.quota.monthlyUsed).toBe(1);
      expect(first.quota.activeUsed).toBe(1);
    }
    const dup = await uploadCatalog({ userId: 'u1', filename: 'copy.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes }, { repo, storage });
    expect(dup.ok).toBe(false);
    if (!dup.ok) {
      expect(dup.error.code).toBe('DUPLICATE_CATALOG');
      expect(dup.duplicateOf?.originalFilename).toBe('catalog-sample.xlsx');
    }
    expect(state.storedObjects.size).toBe(1);
  });
});

describe('catalogs quota and retry rules', () => {
  beforeEach(() => {
    state.catalogs.clear();
    state.tasks.clear();
    state.storedObjects.clear();
    state.overrides = { monthlyQuotaOverride: null, activeQuotaOverride: null };
  });

  it('enforces 100MB max, monthly quota non-restoration on delete, active quota restoration, and retry on failed', async () => {
    const repo = makeMockRepo();
    const storage = makeMockStorage();
    const oversized = new Uint8Array(LIMITS.MAX_FILE_BYTES + 1);
    const sizeCheck = validateUploadFile({ filename: 'huge.pdf', mimeType: 'application/pdf', bytes: oversized });
    expect(!sizeCheck.ok && sizeCheck.error.code === 'FILE_TOO_LARGE').toBe(true);

    const bytes = new Uint8Array(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/golden/catalog-sample.pdf')));
    const uploaded = await uploadCatalog({ userId: 'u1', filename: 'catalog-sample.pdf', mimeType: 'application/pdf', bytes }, { repo, storage });
    expect(uploaded.ok).toBe(true);
    if (!uploaded.ok) return;

    const del = await softDeleteMyCatalog(uploaded.catalog.id, 'u1', repo);
    expect(del.ok).toBe(true);
    if (del.ok) {
      expect(del.data.quota.monthlyUsed).toBe(1);
      expect(del.data.quota.activeUsed).toBe(0);
    }

    const reupload = await uploadCatalog({ userId: 'u1', filename: 'catalog-sample.pdf', mimeType: 'application/pdf', bytes }, { repo, storage });
    expect(reupload.ok).toBe(true);
    if (!reupload.ok) return;

    const failedCat = state.catalogs.get(reupload.catalog.id);
    if (failedCat) state.catalogs.set(failedCat.id, { ...failedCat, status: 'failed', processingError: 'خطأ اختبار' });
    for (const [tid, task] of state.tasks) {
      if (task.catalogId === reupload.catalog.id) state.tasks.set(tid, { ...task, status: 'failed' });
    }
    const retried = await retryMyCatalog(reupload.catalog.id, 'u1', { repo, storage });
    expect(retried.ok).toBe(true);
    if (retried.ok) {
      expect(retried.data.catalog.status).toBe('uploaded');
      while (await claimAndProcessPendingCatalogTask(repo, storage)) {
        // drain queued tasks including prior soft-deleted catalog task
      }
      const listedAfter = await listMyCatalogs('u1', repo);
      expect(listedAfter.items.find((c) => c.id === reupload.catalog.id)?.status).toBe('completed');
    }

    const listed = await listMyCatalogs('u1', repo);
    expect(listed.items).toHaveLength(1);
    state.overrides = { monthlyQuotaOverride: 2, activeQuotaOverride: null };
    const quotaOk = await checkQuota('u1', repo);
    expect(!quotaOk.ok && quotaOk.error.code === 'QUOTA_EXCEEDED').toBe(true);
  });
});
