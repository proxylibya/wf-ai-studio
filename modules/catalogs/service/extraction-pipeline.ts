import {
  deduplicateRows,
  disentangleForPersistence,
  extractFirstPageMetadata,
  extractParts,
  normalizeColumns,
  type HeaderMetadataOcrRunner,
  type LegacyOfficeConverter,
  type OcrRunner,
} from '../../extract/index';
import { saveExtractedParts } from '../../parts/index';
import { indexCatalog } from '../../search/index';
import { upsertSupplierByName } from '../../suppliers/index';
import { createLogger } from '../../../shared/logger';
import type {
  CatalogRecord,
  CatalogRepository,
  ProcessingTaskRecord,
} from '../repository/catalog-repository';
import type { CatalogStorage } from '../repository/storage-repository';

const logger = createLogger('catalogs-pipeline');

export interface ExtractionRunnerOptions {
  ocrRunner?: OcrRunner;
  headerMetadataOcrRunner?: HeaderMetadataOcrRunner;
  legacyConverter?: LegacyOfficeConverter;
}

async function persistExtractedRows(
  catalogId: string,
  supplierId: string,
  extracted: Awaited<ReturnType<typeof extractParts>>,
): Promise<number> {
  const uniqueRows = deduplicateRows(catalogId, normalizeColumns(extracted.pages));
  const disentangledRows = disentangleForPersistence(uniqueRows);
  const savedCount = await saveExtractedParts(catalogId, supplierId, disentangledRows);
  if (savedCount === 0) throw new Error('لم يتم العثور على صفوف قطع صالحة داخل الملف');
  const missingPriceCount = disentangledRows.filter((row) => row.pricePrimary === null).length;
  if (missingPriceCount > 0) {
    logger.info('Rows saved with unavailable/zero price for review', { catalogId, missingPriceCount, savedCount });
  }
  await indexCatalog(catalogId);
  return savedCount;
}

async function processCatalogBytes(
  catalog: CatalogRecord,
  bytes: Uint8Array,
  options: ExtractionRunnerOptions,
  onMetadata: (incomplete: boolean) => void,
): Promise<{ supplierId: string | null; issuedAt: Date | null; firstPageMetadataIncomplete: boolean; savedCount: number }> {
  const extracted = await extractParts({
    fileType: catalog.fileType,
    filename: catalog.originalFilename,
    bytes,
    ...(options.ocrRunner ? { ocrRunner: options.ocrRunner } : {}),
    ...(options.headerMetadataOcrRunner ? { headerMetadataOcrRunner: options.headerMetadataOcrRunner } : {}),
    ...(options.legacyConverter ? { legacyConverter: options.legacyConverter } : {}),
    onOcrProgress: (done, total) => logger.info('OCR progress', { catalogId: catalog.id, done, total }),
  });
  const meta = extractFirstPageMetadata(extracted.pages, extracted);
  onMetadata(meta.firstPageMetadataIncomplete);
  const supplier = await upsertSupplierByName(meta.rawSupplierName ?? 'مورد غير محدد');
  if (!supplier) throw new Error('تعذر تحديد سجل المورد لربط القطع المستخرجة');
  const savedCount = await persistExtractedRows(catalog.id, supplier.id, extracted);
  return { supplierId: supplier.id, issuedAt: meta.issuedAt, firstPageMetadataIncomplete: meta.firstPageMetadataIncomplete, savedCount };
}

export async function runCatalogExtractionPipeline(
  task: ProcessingTaskRecord,
  repo: CatalogRepository,
  storage: CatalogStorage,
  options: ExtractionRunnerOptions = {},
): Promise<void> {
  const catalog = await repo.findById(task.catalogId);
  if (!catalog) {
    await repo.markTaskFailed(task.id, task.catalogId, 'الكتالوج غير موجود أو تم حذفه');
    return;
  }
  let firstPageIncomplete: boolean | undefined;
  try {
    await repo.markCatalogProcessing(catalog.id);
    const bytes = await storage.getObject(catalog.storedBytes);
    if (!bytes || bytes.byteLength === 0) {
      throw new Error('تعذر قراءة بايتات الملف المخزنة للمعالجة');
    }
    const result = await processCatalogBytes(catalog, bytes, options, (flag) => {
      firstPageIncomplete = flag;
    });
    await repo.completeExtractionTask(task.id, catalog.id, result);
    logger.info('Catalog extraction completed', { catalogId: catalog.id, savedCount: result.savedCount });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشلت معالجة الكتالوج أثناء الاستخراج';
    await repo.markTaskFailed(task.id, catalog.id, message, firstPageIncomplete);
    logger.warn('Catalog extraction failed', { catalogId: catalog.id, reason: message });
    throw err;
  }
}
