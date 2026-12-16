import {
  deduplicateRows,
  extractFirstPageMetadata,
  extractParts,
  normalizeColumns,
} from '../../extract/index';
import {
  countPartsByCatalogs,
  listPartIdsByCatalog,
  saveExtractedParts,
} from '../../parts/index';
import { indexCatalog, unindexCatalog } from '../../search/index';
import { getSupplierNames, upsertSupplierByName } from '../../suppliers/index';
import { getUserNamesAndPhones } from '../../users/index';
import type { AdminCatalogItemDto, AdminListQuery } from '../../../shared/contracts/index';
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

async function runSafeReprocessExtraction(
  before: CatalogRecord,
  bytes: Uint8Array,
  deps: CatalogServiceDeps,
  adminRepo: CatalogAdminRepository,
): Promise<CatalogActionResult<ReprocessCatalogOutcome>> {
  try {
    const previousPartIds = await listPartIdsByCatalog(before.id);
    const extracted = await extractParts({
      fileType: before.fileType,
      filename: before.originalFilename,
      bytes,
      ...(deps.extraction?.ocrRunner ? { ocrRunner: deps.extraction.ocrRunner } : {}),
      ...(deps.extraction?.legacyConverter ? { legacyConverter: deps.extraction.legacyConverter } : {}),
    });
    const meta = extractFirstPageMetadata(extracted.pages);
    const supplier = await upsertSupplierByName(meta.rawSupplierName ?? 'مورد غير محدد');
    if (!supplier) return { ok: false, error: createApiError('INTERNAL_ERROR', 'تعذر تحديد سجل المورد لربط القطع') };
    const uniqueRows = deduplicateRows(before.id, normalizeColumns(extracted.pages));
    if (uniqueRows.length === 0) {
      return { ok: false, error: createApiError('VALIDATION_ERROR', 'لم ينتج الاستخراج الجديد أي صفوف صالحة؛ بقيت البيانات السابقة كما هي') };
    }
    const savedCount = await saveExtractedParts(before.id, supplier.id, uniqueRows);
    await indexCatalog(before.id);
    const after = await adminRepo.updateAfterReprocess(before.id, {
      supplierId: meta.rawSupplierName ? supplier.id : null,
      issuedAt: meta.issuedAt,
      firstPageMetadataIncomplete: meta.firstPageMetadataIncomplete,
    });
    return { ok: true, data: { before, after: after ?? before, savedCount, previousPartIds } };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'فشلت إعادة المعالجة وبقيت البيانات السابقة دون تغيير';
    return { ok: false, error: createApiError('INTERNAL_ERROR', msg) };
  }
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
