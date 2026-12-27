import { randomUUID } from 'node:crypto';
import type {
  BaselineComparisonDto,
  CatalogFileTypeDto,
  ExtractionLabRunResponse,
  ExtractionMetadataDto,
  ExtractionMetricsDto,
  LabRowDto,
  PageHealthDto,
} from '../../../shared/contracts/index';
import { normalizeColumns } from '../domain/column-normalizer';
import { disentangleNormalizedRow } from '../domain/deep-disentangler';
import { extractFirstPageMetadata } from '../domain/first-page-metadata';
import type { FirstPageMetadata, RawExtractedPage } from '../domain/types';
import { isPythonExtractorConfigured } from '../parsers/python-client';
import { extractParts } from './extract-service';

const MEASURED_05_BASELINE: BaselineComparisonDto = {
  label: 'المحرك القديم (V1) على ملف 05',
  totalRows: 4044,
  missingItemNumber: 902,
  withOriginalNumber: 0,
  withCarModel: 0,
  rawSupplierName: 'قائمة اﻷسعار',
  supplierWrong: true,
};

const HARD_ANOMALY_FLAGS = new Set([
  'MISSING_ITEM_NUMBER',
  'MISSING_PRICE',
  'INVALID_OEM_SPEC',
  'ZERO_PRICE_IN_SOURCE',
  'SUSPICIOUS_ZERO_OR_DUMMY_PRICE',
  'PRICE_RATIO_ANOMALY',
  'FOREIGN_CURRENCY',
  'LOW_CONFIDENCE',
]);

const MAX_STORED_RUNS = 12;

declare global {
  var __wafarExtractionLabRuns: Map<string, ExtractionLabRunResponse> | undefined;
}

function getRunStore(): Map<string, ExtractionLabRunResponse> {
  if (!globalThis.__wafarExtractionLabRuns) {
    globalThis.__wafarExtractionLabRuns = new Map<string, ExtractionLabRunResponse>();
  }
  return globalThis.__wafarExtractionLabRuns;
}

function hasAnomaly(row: LabRowDto): boolean {
  return row.flags.some((f) => HARD_ANOMALY_FLAGS.has(f));
}

function buildPageHealth(pages: RawExtractedPage[], rows: LabRowDto[]): PageHealthDto[] {
  const rowsByPage = new Map<number, LabRowDto[]>();
  for (const row of rows) {
    const list = rowsByPage.get(row.pageNumber) ?? [];
    list.push(row);
    rowsByPage.set(row.pageNumber, list);
  }
  return pages.map((page) => {
    const pRows = rowsByPage.get(page.pageNumber) ?? [];
    return {
      pageNumber: page.pageNumber,
      rawLineCount: page.lines.length,
      rowCount: pRows.length,
      mergedRows: pRows.filter((r) => r.mergedLineCount > 1).length,
      anomalyCount: pRows.filter(hasAnomaly).length,
      usedOcr: page.usedOcr,
      validRatio: Number((page.validRatio ?? 1).toFixed(3)),
      hasHeaderImage: Boolean(page.hasHeaderImage),
    };
  });
}

function buildMetrics(pages: RawExtractedPage[], rows: LabRowDto[]): ExtractionMetricsDto {
  const totalRows = rows.length;
  const anomalyRows = rows.filter(hasAnomaly).length;
  const confidenceSum = rows.reduce((sum, r) => sum + r.confidence, 0);
  return {
    totalPages: pages.length,
    totalRows,
    cleanRows: totalRows - anomalyRows,
    anomalyRows,
    mergedRows: rows.filter((r) => r.mergedLineCount > 1).length,
    missingItemNumber: rows.filter((r) => !r.itemNumber).length,
    withOriginalNumber: rows.filter((r) => r.originalNumber.length > 0).length,
    withCarModel: rows.filter((r) => r.carModel.length > 0).length,
    withType: rows.filter((r) => r.type.length > 0).length,
    withPrice: rows.filter((r) => r.pricePrimary !== null).length,
    priceAnomalies: rows.filter((r) => r.flags.includes('PRICE_RATIO_ANOMALY')).length,
    lowConfidenceRows: rows.filter((r) => r.flags.includes('LOW_CONFIDENCE')).length,
    ocrPagesCount: pages.filter((p) => p.usedOcr).length,
    averageConfidence: totalRows > 0 ? Number((confidenceSum / totalRows).toFixed(2)) : 0,
  };
}

function buildMetadataDto(
  meta: FirstPageMetadata,
  normalizeSupplier: (raw: string) => string,
): ExtractionMetadataDto {
  return {
    rawSupplierName: meta.rawSupplierName,
    normalizedSupplierName: meta.rawSupplierName ? normalizeSupplier(meta.rawSupplierName) : null,
    issuedAt: meta.issuedAt ? meta.issuedAt.toISOString().slice(0, 10) : null,
    firstPageMetadataIncomplete: meta.firstPageMetadataIncomplete,
    supplierConfidence: meta.supplierConfidence ?? 0,
    supplierSource: meta.supplierSource ?? null,
    issuedAtConfidence: meta.issuedAtConfidence ?? 0,
    issuedAtSource: meta.issuedAtSource ?? null,
    supplierWarning: meta.supplierWarning ?? null,
    headerImageDetected: Boolean(meta.headerImageDetected),
    headerFingerprint: meta.headerFingerprint ?? null,
    headerPhones: meta.headerPhones ?? [],
  };
}

function saveRun(run: ExtractionLabRunResponse): void {
  const store = getRunStore();
  if (store.size >= MAX_STORED_RUNS) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(run.runId, run);
}

export async function runExtractionLabAnalysis(input: {
  filename: string;
  fileType: CatalogFileTypeDto;
  bytes: Uint8Array;
  normalizeSupplier?: (raw: string) => string;
}): Promise<ExtractionLabRunResponse> {
  const startedAt = Date.now();
  const extracted = await extractParts({
    fileType: input.fileType,
    filename: input.filename,
    bytes: input.bytes,
  });
  const normalized = normalizeColumns(extracted.pages);
  const rows = normalized.map((row, idx) => disentangleNormalizedRow(row, idx));
  const meta = extractFirstPageMetadata(extracted.pages, extracted);
  const normFn = input.normalizeSupplier ?? ((raw: string) => raw.trim());
  const isFile05 = input.filename.includes('05_1285e62f') || input.filename === '05.pdf';
  const result: ExtractionLabRunResponse = {
    runId: randomUUID(),
    ranAt: new Date().toISOString(),
    filename: input.filename,
    fileType: input.fileType,
    engine: extracted.engineUsed ?? 'ts-v2-geometric',
    pythonServiceConfigured: isPythonExtractorConfigured(),
    durationMs: Date.now() - startedAt,
    metadata: buildMetadataDto(meta, normFn),
    metrics: buildMetrics(extracted.pages, rows),
    baseline: isFile05 ? MEASURED_05_BASELINE : null,
    pages: buildPageHealth(extracted.pages, rows),
    rows,
  };
  saveRun(result);
  return result;
}

export function overrideLabRunSupplier(input: {
  runId: string;
  supplierName: string;
  issuedAt?: string | null;
  normalizeSupplier?: (raw: string) => string;
}): ExtractionLabRunResponse | null {
  const store = getRunStore();
  const existing = store.get(input.runId);
  if (!existing) return null;
  const normFn = input.normalizeSupplier ?? ((raw: string) => raw.trim());
  const dateProvided = Boolean(input.issuedAt?.trim());
  const issuedAt = input.issuedAt?.trim() || existing.metadata.issuedAt;
  const issuedAtSource = dateProvided ? 'manual-override' : (existing.metadata.issuedAtSource ?? null);
  const issuedAtConfidence = dateProvided ? 1 : (existing.metadata.issuedAtConfidence ?? 0);
  const updated: ExtractionLabRunResponse = {
    ...existing,
    metadata: {
      ...existing.metadata,
      rawSupplierName: input.supplierName.trim(),
      normalizedSupplierName: normFn(input.supplierName.trim()),
      issuedAt,
      firstPageMetadataIncomplete: issuedAt === null,
      supplierConfidence: 1,
      supplierSource: 'manual-override',
      issuedAtConfidence,
      issuedAtSource,
      supplierWarning: null,
    },
  };
  store.set(updated.runId, updated);
  return updated;
}

export function getLabRunById(runId: string): ExtractionLabRunResponse | null {
  return getRunStore().get(runId) ?? null;
}
