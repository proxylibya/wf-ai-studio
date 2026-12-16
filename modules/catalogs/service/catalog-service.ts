import crypto from 'node:crypto';
import { getQuotaOverrides } from '../../users/index';
import { createApiError, type ApiError } from '../../../shared/errors';
import { createLogger } from '../../../shared/logger';
import { validateUploadFile } from '../domain/file-validator';
import { computeFileHash } from '../domain/hash';
import {
  computeQuotaSummary,
  evaluateQuotaDecision,
  formatTripoliDate,
  resolveLibyaMonthRange,
  type QuotaSummary,
} from '../domain/quota';
import {
  CatalogRepository,
  type CatalogRecord,
  type ProcessingTaskRecord,
} from '../repository/catalog-repository';
import { createCatalogStorage, type CatalogStorage } from '../repository/storage-repository';

const logger = createLogger('catalogs');

export interface UploadCatalogInput {
  userId: string;
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface DuplicateCatalogInfo {
  id: string;
  originalFilename: string;
  uploadedAt: string;
}

export type UploadCatalogResult =
  | { ok: true; catalog: CatalogRecord; task: ProcessingTaskRecord; quota: QuotaSummary }
  | { ok: false; error: ApiError; duplicateOf?: DuplicateCatalogInfo };

export type CatalogActionResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export interface CatalogServiceDeps {
  repo?: CatalogRepository;
  storage?: CatalogStorage;
}

export async function getUserQuotaSummary(
  userId: string,
  repo: CatalogRepository = new CatalogRepository(),
): Promise<QuotaSummary> {
  const { startUtc, endUtc } = resolveLibyaMonthRange();
  const [monthlyUsed, activeUsed, overrides] = await Promise.all([
    repo.countMonthlyUploads(userId, startUtc, endUtc),
    repo.countActiveCatalogs(userId),
    getQuotaOverrides(userId),
  ]);
  return computeQuotaSummary({
    monthlyUsed,
    activeUsed,
    monthlyOverride: overrides.monthlyQuotaOverride,
    activeOverride: overrides.activeQuotaOverride,
  });
}

export async function checkQuota(
  userId: string,
  repo: CatalogRepository = new CatalogRepository(),
): Promise<{ ok: true; summary: QuotaSummary } | { ok: false; error: ApiError }> {
  const summary = await getUserQuotaSummary(userId, repo);
  const error = evaluateQuotaDecision(summary);
  if (error) return { ok: false, error };
  return { ok: true, summary };
}

async function storeAndQueueCatalog(
  input: UploadCatalogInput,
  normalizedFilename: string,
  extension: string,
  fileType: 'Excel' | 'PDF' | 'Word',
  fileHash: string,
  deps: { repo: CatalogRepository; storage: CatalogStorage },
): Promise<UploadCatalogResult> {
  const objectKey = `catalogs/${input.userId}/${crypto.randomUUID()}${extension}`;
  await deps.storage.putObject(objectKey, input.bytes, input.mimeType || 'application/octet-stream');
  const { catalog, task } = await deps.repo.insertCatalogWithTask({
    userId: input.userId,
    fileHash,
    storedBytes: objectKey,
    originalFilename: normalizedFilename,
    fileSizeBytes: input.bytes.byteLength,
    fileType,
  });
  // S02 temporary stub transitions uploaded -> processing and halts until S03 extraction (D-059)
  await claimAndProcessPendingCatalogTask(deps.repo, deps.storage);
  const updatedCatalog = (await deps.repo.findByIdForUser(catalog.id, input.userId)) ?? catalog;
  const quota = await getUserQuotaSummary(input.userId, deps.repo);
  logger.info('Catalog uploaded and queued', { catalogId: catalog.id, fileType: catalog.fileType });
  return { ok: true, catalog: updatedCatalog, task, quota };
}

export async function uploadCatalog(
  input: UploadCatalogInput,
  deps: CatalogServiceDeps = {},
): Promise<UploadCatalogResult> {
  const repo = deps.repo ?? new CatalogRepository();
  const storage = deps.storage ?? createCatalogStorage();
  const validation = validateUploadFile({
    filename: input.filename,
    mimeType: input.mimeType,
    bytes: input.bytes,
  });
  if (!validation.ok) return { ok: false, error: validation.error };
  const quotaCheck = await checkQuota(input.userId, repo);
  if (!quotaCheck.ok) return { ok: false, error: quotaCheck.error };
  const fileHash = computeFileHash(input.bytes);
  const existing = await repo.findActiveByHash(fileHash);
  if (existing) {
    return {
      ok: false,
      error: createApiError('DUPLICATE_CATALOG', `هذا الملف موجود، رُفع بتاريخ ${formatTripoliDate(existing.uploadedAt)}`),
      duplicateOf: {
        id: existing.id,
        originalFilename: existing.originalFilename,
        uploadedAt: existing.uploadedAt.toISOString(),
      },
    };
  }
  return storeAndQueueCatalog(input, validation.normalizedFilename, validation.extension, validation.fileType, fileHash, { repo, storage });
}

export async function listMyCatalogs(
  userId: string,
  repo: CatalogRepository = new CatalogRepository(),
): Promise<{ items: CatalogRecord[]; quota: QuotaSummary }> {
  const [items, quota] = await Promise.all([
    repo.listByUser(userId),
    getUserQuotaSummary(userId, repo),
  ]);
  return { items, quota };
}

export async function softDeleteMyCatalog(
  catalogId: string,
  userId: string,
  repo: CatalogRepository = new CatalogRepository(),
): Promise<CatalogActionResult<{ id: string; quota: QuotaSummary }>> {
  const deleted = await repo.softDelete(catalogId, userId);
  if (!deleted) {
    return { ok: false, error: createApiError('NOT_FOUND', 'الملف غير موجود أو لا تملك صلاحيته') };
  }
  const quota = await getUserQuotaSummary(userId, repo);
  logger.info('Catalog soft deleted', { catalogId });
  return { ok: true, data: { id: deleted.id, quota } };
}

export async function retryMyCatalog(
  catalogId: string,
  userId: string,
  deps: CatalogServiceDeps = {},
): Promise<CatalogActionResult<{ catalog: CatalogRecord; taskId: string }>> {
  const repo = deps.repo ?? new CatalogRepository();
  const storage = deps.storage ?? createCatalogStorage();
  const catalog = await repo.findByIdForUser(catalogId, userId);
  if (!catalog) {
    return { ok: false, error: createApiError('NOT_FOUND', 'الملف غير موجود') };
  }
  if (catalog.status !== 'failed') {
    return {
      ok: false,
      error: createApiError('CONFLICT', 'يمكن إعادة المحاولة للملفات الفاشلة فقط'),
    };
  }
  if (await repo.hasActiveTask(catalog.id)) {
    return { ok: false, error: createApiError('CONFLICT', 'توجد مهمة معالجة نشطة لهذا الملف') };
  }
  const hasBytes = await storage.hasObject(catalog.storedBytes);
  if (!hasBytes) {
    return {
      ok: false,
      error: createApiError('NOT_FOUND', 'تعذر العثور على بايتات الملف المخزنة لإعادة المحاولة'),
    };
  }
  const task = await repo.scheduleRetry(catalog.id, userId);
  if (!task) {
    return { ok: false, error: createApiError('CONFLICT', 'تعذر جدولة إعادة المحاولة للملف') };
  }
  await claimAndProcessPendingCatalogTask(repo, storage);
  const refreshed = (await repo.findByIdForUser(catalog.id, userId)) ?? catalog;
  return { ok: true, data: { catalog: refreshed, taskId: task.id } };
}

export async function claimAndProcessPendingCatalogTask(
  repo: CatalogRepository = new CatalogRepository(),
  storage: CatalogStorage = createCatalogStorage(),
): Promise<boolean> {
  const task = await repo.claimNextPendingTask();
  if (!task) return false;
  try {
    void storage;
    await repo.completeStubTask(task.id, task.catalogId);
    return true;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'فشلت جدولة المعالجة المؤقتة';
    await repo.markTaskFailed(task.id, task.catalogId, msg);
    return false;
  }
}

export async function countCatalogs(
  repo: CatalogRepository = new CatalogRepository(),
): Promise<number> {
  return repo.countAllActive();
}
