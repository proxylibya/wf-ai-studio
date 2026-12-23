import {
  deduplicateRows,
  disentangleForPersistence,
  extractFirstPageMetadata,
  extractParts,
  normalizeColumns,
} from '../../extract/index';
import {
  countPartsByCatalogs,
  listPartIdsByCatalog,
  reassignCatalogPartsSupplier,
  saveExtractedParts,
} from '../../parts/index';
import { indexCatalog, unindexCatalog } from '../../search/index';
import {
  getSupplierNames,
  linkSupplierIdentitySignals,
  matchSupplierByFingerprintOrPhones,
  upsertSupplierByName,
} from '../../suppliers/index';
import { getUserNamesAndPhones } from '../../users/index';
import type {
  AdminCatalogItemDto,
  AdminListQuery,
  AdminUpdateCatalogMetadataRequest,
} from '../../../shared/contracts/index';
import { createApiError } from '../../../shared/errors';
import { createLogger } from '../../../shared/logger';
import { CatalogAdminRepository } from '../repository/catalog-admin-repository';
import { CatalogRepository, type CatalogRecord } from '../repository/catalog-repository';
import { createCatalogStorage } from '../repository/storage-repository';
import type { CatalogActionResult, CatalogServiceDeps } from './catalog-service';

const logger = createLogger('catalogs-admin');

function sortAdminCatalogs(items: AdminCatalogItemDto[], sort: string, dir: 'asc' | 'desc'): void {
  const factor = dir === 'asc' ? 1 : -1;
  items.sort((a, b) => {
    switch (sort) {
      case 'originalFilename':
      case 'ownerName':
      case 'status':
      case 'fileType':
        return a[sort].localeCompare(b[sort], 'ar') * factor;
      case 'supplierName':
        return (a.supplierName ?? '').localeCompare(b.supplierName ?? '', 'ar') * factor;
      case 'partsCount':
        return (a.partsCount - b.partsCount) * factor;
      case 'fileSizeBytes':
        return (a.fileSizeBytes - b.fileSizeBytes) * factor;
      case 'uploadedAt':
      default:
        return (new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()) * factor;
    }
  });
}

function mapAdminCatalogRow(
  item: CatalogRecord,
  usersMap: Map<string, { fullName: string; phone: string }>,
  suppliersMap: Map<string, string>,
  partsCounts: Map<string, number>,
): AdminCatalogItemDto {
  const owner = usersMap.get(item.userId);
  return {
    id: item.id,
    userId: item.userId,
    ownerName: owner?.fullName ?? 'غير معروف',
    ownerPhone: owner?.phone ?? '',
    supplierId: item.supplierId,
    supplierName: item.supplierId ? (suppliersMap.get(item.supplierId) ?? null) : null,
    issuedAt: item.issuedAt ? item.issuedAt.toISOString().slice(0, 10) : null,
    firstPageMetadataIncomplete: item.firstPageMetadataIncomplete,
    supplierSource: item.supplierSource,
    issuedAtSource: item.issuedAtSource,
    supplierWarning: item.supplierWarning,
    headerPhones: item.headerPhones,
    headerFingerprint: item.headerFingerprint,
    originalFilename: item.originalFilename,
    fileType: item.fileType,
    fileSizeBytes: item.fileSizeBytes,
    status: item.status,
    partsCount: partsCounts.get(item.id) ?? 0,
    processingError: item.processingError,
    uploadedAt: item.uploadedAt.toISOString(),
    createdAt: item.createdAt.toISOString(),
  };
}

export async function adminListCatalogs(
  query: AdminListQuery,
  adminRepo: CatalogAdminRepository = new CatalogAdminRepository(),
): Promise<{ items: AdminCatalogItemDto[]; totalCount: number }> {
  const raw = await adminRepo.listAllActive();
  const supplierIds = raw.map((c) => c.supplierId).filter((id): id is string => id !== null);
  const [usersMap, suppliersMap, partsCounts] = await Promise.all([
    getUserNamesAndPhones(raw.map((c) => c.userId)),
    getSupplierNames(supplierIds),
    countPartsByCatalogs(raw.map((c) => c.id)),
  ]);
  const needle = query.q.trim().toLowerCase();
  const mapped = raw
    .map((item) => mapAdminCatalogRow(item, usersMap, suppliersMap, partsCounts))
    .filter((row) => {
      if (!needle) return true;
      return `${row.originalFilename} ${row.ownerName} ${row.ownerPhone} ${row.supplierName ?? ''} ${row.status}`
        .toLowerCase()
        .includes(needle);
    });
  sortAdminCatalogs(mapped, query.sort, query.dir);
  const offset = (query.page - 1) * query.pageSize;
  return { items: mapped.slice(offset, offset + query.pageSize), totalCount: mapped.length };
}

export async function adminDeleteCatalog(
  catalogId: string,
  adminRepo: CatalogAdminRepository = new CatalogAdminRepository(),
): Promise<CatalogActionResult<CatalogRecord>> {
  const deleted = await adminRepo.softDeleteAny(catalogId);
  if (!deleted) {
    return { ok: false, error: createApiError('NOT_FOUND', 'الملف غير موجود') };
  }
  await unindexCatalog(deleted.id);
  logger.info('Admin deleted catalog', { catalogId });
  return { ok: true, data: deleted };
}

export interface ReprocessCatalogOutcome {
  before: CatalogRecord;
  after: CatalogRecord;
  savedCount: number;
  previousPartIds: string[];
}

export async function adminReprocessCatalog(
  catalogId: string,
  deps: CatalogServiceDeps = {},
): Promise<CatalogActionResult<ReprocessCatalogOutcome>> {
  const repo = deps.repo ?? new CatalogRepository();
  const storage = deps.storage ?? createCatalogStorage();
  const before = await repo.findById(catalogId);
  if (!before) return { ok: false, error: createApiError('NOT_FOUND', 'الملف غير موجود') };
  if (await repo.hasActiveTask(catalogId)) {
    return { ok: false, error: createApiError('CONFLICT', 'توجد مهمة معالجة نشطة لهذا الملف') };
  }
  if (before.fileHash === 'manual-admin-catalog' || !(await storage.hasObject(before.storedBytes))) {
    return { ok: false, error: createApiError('NOT_FOUND', 'تعذر العثور على بايتات الملف لإعادة المعالجة') };
  }
  const bytes = await storage.getObject(before.storedBytes);
  if (!bytes || bytes.byteLength === 0) {
    return { ok: false, error: createApiError('NOT_FOUND', 'تعذر قراءة بايتات الملف المخزنة') };
  }
  return runSafeReprocessExtraction(before, bytes, deps, new CatalogAdminRepository());
}

async function runReprocessExtractAndMeta(
  before: CatalogRecord,
  bytes: Uint8Array,
  deps: CatalogServiceDeps,
) {
  const preLayer0 = await matchSupplierByFingerprintOrPhones({
    headerFingerprint: before.headerFingerprint,
    headerPhones: before.headerPhones,
  });
  const extracted = await extractParts({
    fileType: before.fileType,
    filename: before.originalFilename,
    bytes,
    ...(preLayer0 ? { matchedSupplierName: preLayer0.supplier.name, matchedSupplierSource: preLayer0.source } : {}),
    ...(deps.extraction?.ocrRunner ? { ocrRunner: deps.extraction.ocrRunner } : {}),
    ...(deps.extraction?.headerMetadataOcrRunner ? { headerMetadataOcrRunner: deps.extraction.headerMetadataOcrRunner } : {}),
    ...(deps.extraction?.legacyConverter ? { legacyConverter: deps.extraction.legacyConverter } : {}),
  });
  const postLayer0 = preLayer0 ?? await matchSupplierByFingerprintOrPhones({
    headerFingerprint: extracted.headerFingerprint,
    headerPhones: extracted.headerPhones,
  });
  const meta = extractFirstPageMetadata(extracted.pages, {
    ...extracted,
    matchedSupplierName: postLayer0?.supplier.name ?? null,
    matchedSupplierSource: postLayer0?.source ?? null,
  });
  const rawName = meta.rawSupplierName?.trim() ?? '';
  const supplier = postLayer0?.supplier ?? (rawName.length >= 2 && rawName !== 'مورد غير محدد' ? await upsertSupplierByName(rawName) : null);
  return { extracted, meta, supplier };
}

async function runSafeReprocessExtraction(
  before: CatalogRecord,
  bytes: Uint8Array,
  deps: CatalogServiceDeps,
  adminRepo: CatalogAdminRepository,
): Promise<CatalogActionResult<ReprocessCatalogOutcome>> {
  try {
    const previousPartIds = await listPartIdsByCatalog(before.id);
    const { extracted, meta, supplier } = await runReprocessExtractAndMeta(before, bytes, deps);
    const uniqueRows = deduplicateRows(before.id, normalizeColumns(extracted.pages));
    if (uniqueRows.length === 0) {
      return { ok: false, error: createApiError('VALIDATION_ERROR', 'لم ينتج الاستخراج الجديد أي صفوف صالحة؛ بقيت البيانات السابقة كما هي') };
    }
    const savedCount = await saveExtractedParts(before.id, supplier?.id ?? null, disentangleForPersistence(uniqueRows));
    await indexCatalog(before.id);
    const after = await adminRepo.updateAfterReprocess(before.id, {
      supplierId: supplier?.id ?? null,
      issuedAt: meta.issuedAt,
      firstPageMetadataIncomplete: meta.firstPageMetadataIncomplete,
      headerFingerprint: meta.headerFingerprint ?? null,
      headerPhones: meta.headerPhones ?? [],
      supplierSource: meta.supplierSource ?? null,
      issuedAtSource: meta.issuedAtSource ?? null,
      supplierWarning: meta.supplierWarning ?? null,
    });
    return { ok: true, data: { before, after: after ?? before, savedCount, previousPartIds } };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'فشلت إعادة المعالجة وبقيت البيانات السابقة دون تغيير';
    return { ok: false, error: createApiError('INTERNAL_ERROR', msg) };
  }
}

export async function adminUpdateCatalogMetadata(
  catalogId: string,
  payload: AdminUpdateCatalogMetadataRequest,
  repo: CatalogRepository = new CatalogRepository(),
  adminRepo: CatalogAdminRepository = new CatalogAdminRepository(),
): Promise<CatalogActionResult<{ before: CatalogRecord; after: CatalogRecord; supplierName: string }>> {
  const before = await repo.findById(catalogId);
  if (!before) return { ok: false, error: createApiError('NOT_FOUND', 'الملف غير موجود') };
  const supplier = await upsertSupplierByName(payload.supplierName);
  if (!supplier) return { ok: false, error: createApiError('VALIDATION_ERROR', 'اسم المورد غير صالح') };
  const nextIssuedAt =
    payload.issuedAt === undefined ? before.issuedAt : payload.issuedAt ? new Date(`${payload.issuedAt}T00:00:00.000Z`) : null;
  if (nextIssuedAt && Number.isNaN(nextIssuedAt.getTime())) {
    return { ok: false, error: createApiError('VALIDATION_ERROR', 'تاريخ الإصدار غير صالح') };
  }
  const after = await adminRepo.updateMetadata(catalogId, {
    supplierId: supplier.id,
    issuedAt: nextIssuedAt,
    firstPageMetadataIncomplete: nextIssuedAt === null,
    supplierSource: 'manual-override',
    issuedAtSource: payload.issuedAt !== undefined ? 'manual-override' : before.issuedAtSource,
    supplierWarning: null,
  });
  if (!after) return { ok: false, error: createApiError('NOT_FOUND', 'الملف غير موجود') };
  await linkSupplierIdentitySignals(supplier.id, {
    headerFingerprint: before.headerFingerprint,
    headerPhones: before.headerPhones,
  });
  await reassignCatalogPartsSupplier(catalogId, supplier.id);
  await indexCatalog(catalogId);
  return { ok: true, data: { before, after, supplierName: supplier.name } };
}

export async function ensureManualCatalog(
  adminUserId: string,
  adminRepo: CatalogAdminRepository = new CatalogAdminRepository(),
): Promise<CatalogRecord> {
  return adminRepo.findOrCreateManualCatalog(adminUserId);
}

export async function listCompletedCatalogOptions(
  repo: CatalogRepository = new CatalogRepository(),
): Promise<Array<{ id: string; originalFilename: string }>> {
  const rows = await repo.listCompletedActive();
  return rows.map((row) => ({ id: row.id, originalFilename: row.originalFilename }));
}
