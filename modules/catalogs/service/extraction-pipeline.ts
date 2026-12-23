import {
  deduplicateRows,
  disentangleForPersistence,
  extractFirstPageMetadata,
  extractHeaderMetadataWithFallback,
  extractParts,
  inspectPdfHeaderSignals,
  normalizeColumns,
  type ExtractedCatalogData,
  type FirstPageMetadata,
  type HeaderMetadataOcrRunner,
  type LegacyOfficeConverter,
  type OcrRunner,
  type RawExtractedPage,
} from '../../extract/index';
import { saveExtractedParts } from '../../parts/index';
import { indexCatalog } from '../../search/index';
import {
  matchSupplierByFingerprintOrPhones,
  upsertSupplierByName,
} from '../../suppliers/index';
import type { MetadataSource } from '../../../shared/constants';
import { getEnv } from '../../../shared/env';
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

interface StageOneResult {
  meta: FirstPageMetadata;
  supplierId: string | null;
  supplierName: string | null;
  matchedSupplierName: string | null;
  matchedSupplierSource: 'header-fingerprint' | 'phone-match' | null;
}

function isRealSupplierName(name: string | null | undefined): name is string {
  if (!name) return false;
  const trimmed = name.trim();
  return trimmed.length >= 2 && trimmed !== 'مورد غير محدد';
}

function buildStageOnePages(
  firstPage: RawExtractedPage | null,
  lastPageFooterLines: string[],
): RawExtractedPage[] {
  const pages: RawExtractedPage[] = [];
  if (firstPage) pages.push(firstPage);
  if (lastPageFooterLines.length > 0) {
    pages.push({ pageNumber: 2, lines: [], footerLines: lastPageFooterLines, rows: [], usedOcr: false });
  }
  return pages;
}

async function runOptionalStageOneHeaderOcr(
  catalog: CatalogRecord,
  bytes: Uint8Array,
  signals: Awaited<ReturnType<typeof inspectPdfHeaderSignals>>,
  pages: RawExtractedPage[],
  meta: FirstPageMetadata,
  options: ExtractionRunnerOptions,
): Promise<FirstPageMetadata> {
  const shouldRun =
    Boolean(options.headerMetadataOcrRunner) &&
    (signals.hasHeaderImage || signals.headerGarbled || meta.rawSupplierName === null || meta.supplierSource === 'filename-fallback');
  if (!shouldRun || !options.headerMetadataOcrRunner) return meta;
  const headerOcr = await extractHeaderMetadataWithFallback({
    pdfBytes: bytes,
    filename: catalog.originalFilename,
    customRunner: options.headerMetadataOcrRunner,
  });
  if (!headerOcr) return meta;
  return extractFirstPageMetadata(pages, {
    filename: catalog.originalFilename,
    pdfInfo: signals.pdfInfo,
    headerFingerprint: signals.headerFingerprint,
    headerPhones: signals.headerPhones,
    headerGarbled: signals.headerGarbled,
    hasHeaderImage: signals.hasHeaderImage,
    headerSupplierOverride: headerOcr.supplierName,
    headerIssuedAtOverride: headerOcr.issuedAt,
    headerMetadataConfidence: headerOcr.confidence,
  });
}

function toStageOneMeta(
  pages: RawExtractedPage[],
  filename: string,
  signals: Awaited<ReturnType<typeof inspectPdfHeaderSignals>>,
  layer0: Awaited<ReturnType<typeof matchSupplierByFingerprintOrPhones>>,
): FirstPageMetadata {
  return extractFirstPageMetadata(pages, {
    filename,
    pdfInfo: signals.pdfInfo,
    headerFingerprint: signals.headerFingerprint,
    headerPhones: signals.headerPhones,
    headerGarbled: signals.headerGarbled,
    hasHeaderImage: signals.hasHeaderImage,
    matchedSupplierName: layer0?.supplier.name ?? null,
    matchedSupplierSource: layer0?.source ?? null,
  });
}

async function resolveStageOnePdf(
  catalog: CatalogRecord,
  bytes: Uint8Array,
  options: ExtractionRunnerOptions,
): Promise<StageOneResult | null> {
  if (catalog.fileType !== 'PDF') return null;
  try {
    const signals = await inspectPdfHeaderSignals(bytes);
    const layer0 = await matchSupplierByFingerprintOrPhones({
      headerFingerprint: signals.headerFingerprint,
      headerPhones: signals.headerPhones,
    });
    const pages = buildStageOnePages(signals.firstPage, signals.lastPageFooterLines);
    const baseMeta = toStageOneMeta(pages, catalog.originalFilename, signals, layer0);
    const meta = layer0 ? baseMeta : await runOptionalStageOneHeaderOcr(catalog, bytes, signals, pages, baseMeta, options);
    const supplier = layer0?.supplier ?? (isRealSupplierName(meta.rawSupplierName) ? await upsertSupplierByName(meta.rawSupplierName) : null);
    return {
      meta, supplierId: supplier?.id ?? null, supplierName: supplier?.name ?? null,
      matchedSupplierName: layer0?.supplier.name ?? null, matchedSupplierSource: layer0?.source ?? null,
    };
  } catch (err: unknown) {
    logger.warn('Stage 1 header inspection skipped', { catalogId: catalog.id, reason: err instanceof Error ? err.message : String(err) });
    return null;
  }
}

async function persistStageOneMetadata(
  repo: CatalogRepository,
  catalogId: string,
  stage1: StageOneResult,
): Promise<void> {
  await repo.saveStageOneMetadata(catalogId, {
    supplierId: stage1.supplierId,
    supplierName: stage1.supplierName,
    issuedAt: stage1.meta.issuedAt,
    firstPageMetadataIncomplete: stage1.meta.firstPageMetadataIncomplete,
    headerFingerprint: stage1.meta.headerFingerprint ?? null,
    headerPhones: stage1.meta.headerPhones ?? [],
    supplierSource: stage1.meta.supplierSource ?? null,
    issuedAtSource: stage1.meta.issuedAtSource ?? null,
    supplierWarning: stage1.meta.supplierWarning ?? null,
  });
}

async function persistExtractedRows(
  catalogId: string,
  supplierId: string | null,
  extracted: ExtractedCatalogData,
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

interface ProcessedCatalogOutcome {
  supplierId: string | null;
  issuedAt: Date | null;
  firstPageMetadataIncomplete: boolean;
  headerFingerprint: string | null;
  headerPhones: string[];
  supplierSource: MetadataSource | null;
  issuedAtSource: MetadataSource | null;
  supplierWarning: string | null;
  savedCount: number;
}

async function resolveFinalMetaAndSupplier(
  stage1: StageOneResult | null,
  extracted: ExtractedCatalogData,
): Promise<{ meta: FirstPageMetadata; supplierId: string | null }> {
  const layer0 = stage1?.matchedSupplierName && stage1.matchedSupplierSource
    ? { name: stage1.matchedSupplierName, source: stage1.matchedSupplierSource }
    : await matchSupplierByFingerprintOrPhones({
        headerFingerprint: extracted.headerFingerprint,
        headerPhones: extracted.headerPhones,
      }).then((m) => (m ? { name: m.supplier.name, source: m.source } : null));
  const meta = extractFirstPageMetadata(extracted.pages, {
    ...extracted, matchedSupplierName: layer0?.name ?? null, matchedSupplierSource: layer0?.source ?? null,
  });
  const supplier = stage1?.supplierId && layer0?.name === stage1.supplierName
    ? { id: stage1.supplierId }
    : isRealSupplierName(meta.rawSupplierName) ? await upsertSupplierByName(meta.rawSupplierName) : null;
  return { meta, supplierId: supplier?.id ?? null };
}

async function processCatalogBytes(
  catalog: CatalogRecord,
  bytes: Uint8Array,
  repo: CatalogRepository,
  options: ExtractionRunnerOptions,
  onMetadata: (incomplete: boolean) => void,
): Promise<ProcessedCatalogOutcome> {
  const stage1 = await resolveStageOnePdf(catalog, bytes, options);
  if (stage1) {
    onMetadata(stage1.meta.firstPageMetadataIncomplete);
    await persistStageOneMetadata(repo, catalog.id, stage1);
  }
  const extracted = await extractParts({
    fileType: catalog.fileType, filename: catalog.originalFilename, bytes,
    ocrDeadlineMs: getEnv().OCR_DEADLINE_MS,
    ...(stage1?.matchedSupplierName ? { matchedSupplierName: stage1.matchedSupplierName } : {}),
    ...(stage1?.matchedSupplierSource ? { matchedSupplierSource: stage1.matchedSupplierSource } : {}),
    ...(options.ocrRunner ? { ocrRunner: options.ocrRunner } : {}),
    ...(options.headerMetadataOcrRunner ? { headerMetadataOcrRunner: options.headerMetadataOcrRunner } : {}),
    ...(options.legacyConverter ? { legacyConverter: options.legacyConverter } : {}),
    onOcrProgress: (done, total) => logger.info('OCR progress', { catalogId: catalog.id, done, total }),
  });
  const { meta, supplierId } = await resolveFinalMetaAndSupplier(stage1, extracted);
  const combinedWarning = [meta.supplierWarning, extracted.ocrWarning].filter((v): v is string => Boolean(v && v.trim())).join(' | ') || null;
  const incomplete = meta.firstPageMetadataIncomplete || Boolean(extracted.ocrWarning);
  onMetadata(incomplete);
  const savedCount = await persistExtractedRows(catalog.id, supplierId, extracted);
  return {
    supplierId, issuedAt: meta.issuedAt, firstPageMetadataIncomplete: incomplete,
    headerFingerprint: meta.headerFingerprint ?? null, headerPhones: meta.headerPhones ?? [],
    supplierSource: meta.supplierSource ?? null, issuedAtSource: meta.issuedAtSource ?? null,
    supplierWarning: combinedWarning, savedCount,
  };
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
    const result = await processCatalogBytes(catalog, bytes, repo, options, (flag) => {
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
