import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deduplicateRows,
  extractFirstPageMetadata,
  extractParts,
  normalizeColumns,
} from '../../modules/extract/index';
import {
  PartRepository,
  countParts,
  countPartsByCatalogs,
  saveExtractedParts,
} from '../../modules/parts/index';
import { SearchIndexRepository, indexCatalog } from '../../modules/search/index';
import {
  CatalogRepository,
  claimAndProcessPendingCatalogTask,
  listMyCatalogs,
  retryMyCatalog,
  softDeleteMyCatalog,
  uploadCatalog,
  type CatalogStorage,
} from '../../modules/catalogs/index';

vi.mock('../../modules/users/index', () => ({
  getQuotaOverrides: vi.fn(async () => ({ monthlyQuotaOverride: null, activeQuotaOverride: null })),
  getUserAccessById: vi.fn(async () => null),
  getUserAccessByPhone: vi.fn(async () => null),
  createUser: vi.fn(),
  countUsers: vi.fn(async () => 0),
}));

function makeMemoryStorage(): CatalogStorage {
  const objects = new Map<string, Uint8Array>();
  return {
    async putObject(key, bytes) {
      objects.set(key, new Uint8Array(bytes));
    },
    async hasObject(key) {
      return objects.has(key);
    },
    async getObject(key) {
      return objects.get(key) ?? null;
    },
    async deleteObject(key) {
      objects.delete(key);
    },
  };
}

function readGolden(filename: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/golden', filename)));
}

async function testGoldenFormats(): Promise<void> {
  const repo = new CatalogRepository();
  const storage = makeMemoryStorage();
  const xlsxRes = await uploadCatalog(
    {
      userId: 'u-s03',
      filename: 'catalog-sample.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bytes: readGolden('catalog-sample.xlsx'),
    },
    { repo, storage },
  );
  expect(xlsxRes.ok && xlsxRes.catalog.status === 'uploaded').toBe(true);
  if (xlsxRes.ok) {
    expect(await claimAndProcessPendingCatalogTask(repo, storage)).toBe(true);
    const done = (await listMyCatalogs('u-s03', repo)).items.find((c) => c.id === xlsxRes.catalog.id);
    expect(done?.status).toBe('completed');
    expect(done?.supplierName).toBe('النور لقطع الغيار');
    expect(done?.partsCount).toBe(2);
    expect(done?.firstPageMetadataIncomplete).toBe(false);
  }
  const docxRes = await uploadCatalog(
    {
      userId: 'u-s03',
      filename: 'catalog-sample.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes: readGolden('catalog-sample.docx'),
    },
    { repo, storage },
  );
  expect(docxRes.ok && docxRes.catalog.status === 'uploaded').toBe(true);
  if (docxRes.ok) {
    expect(await claimAndProcessPendingCatalogTask(repo, storage)).toBe(true);
    const done = (await listMyCatalogs('u-s03', repo)).items.find((c) => c.id === docxRes.catalog.id);
    expect(done?.status).toBe('completed');
    expect(done?.supplierName).toBe('الوفاق لبيع قطع السيارات');
    expect(done?.partsCount).toBe(1);
  }
  const pdfRes = await uploadCatalog(
    {
      userId: 'u-s03',
      filename: 'catalog-sample.pdf',
      mimeType: 'application/pdf',
      bytes: readGolden('catalog-sample.pdf'),
    },
    { repo, storage },
  );
  expect(pdfRes.ok && pdfRes.catalog.status === 'uploaded').toBe(true);
  if (pdfRes.ok) {
    expect(await claimAndProcessPendingCatalogTask(repo, storage)).toBe(true);
    const done = (await listMyCatalogs('u-s03', repo)).items.find((c) => c.id === pdfRes.catalog.id);
    expect(done?.status).toBe('completed');
    expect(done?.partsCount).toBe(1);
  }
  expect(await countParts()).toBe(4);
  if (xlsxRes.ok) {
    await softDeleteMyCatalog(xlsxRes.catalog.id, 'u-s03', repo);
    expect(new SearchIndexRepository().isCatalogIndexedInMemory(xlsxRes.catalog.id)).toBe(false);
  }
}

async function testScannedOcrAndRetry(): Promise<void> {
  const repo = new CatalogRepository();
  const storage = makeMemoryStorage();
  const failedUpload = await uploadCatalog(
    {
      userId: 'u-ocr',
      filename: 'catalog-scanned.pdf',
      mimeType: 'application/pdf',
      bytes: readGolden('catalog-scanned.pdf'),
    },
    { repo, storage },
  );
  expect(failedUpload.ok).toBe(true);
  if (!failedUpload.ok) return;
  expect(failedUpload.catalog.status).toBe('uploaded');
  await claimAndProcessPendingCatalogTask(repo, storage, {
    ocrRunner: async () => {
      throw new Error('فشل OCR المحلي في استخراج نص مقروء من الصفحة 1');
    },
  });
  const afterFail = (await listMyCatalogs('u-ocr', repo)).items.find((c) => c.id === failedUpload.catalog.id);
  expect(afterFail?.status).toBe('failed');
  expect(afterFail?.processingError).toContain('OCR');

  const retried = await retryMyCatalog(failedUpload.catalog.id, 'u-ocr', { repo, storage });
  expect(retried.ok && retried.data.catalog.status === 'uploaded').toBe(true);
  if (retried.ok) {
    await claimAndProcessPendingCatalogTask(repo, storage, {
      ocrRunner: async () =>
        [
          'شركة الأمل لقطع الغيار - 2026-03-10',
          'رقم الصنف | اسم الصنف | الرقم الأصلي | الشركة | نقدي',
          'S-901 | بطارية تويوتا كامري | BAT-70 | ACDelco | 210.000',
        ].join('\n'),
    });
    const afterRetry = (await listMyCatalogs('u-ocr', repo)).items.find((c) => c.id === failedUpload.catalog.id);
    expect(afterRetry?.status).toBe('completed');
    expect(afterRetry?.supplierName).toBe('الأمل لقطع الغيار');
    expect(afterRetry?.partsCount).toBe(1);
  }
}

beforeEach(() => {
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarProcessingTasks?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarSearchIndexedCatalogs?.clear();
});

describe('S03 full F05 extraction pipeline across formats & OCR', () => {
  it('extracts Excel, Word (gridSpan), and text PDF golden fixtures end-to-end', testGoldenFormats);
  it('routes scanned PDF through OCR, marks failed on OCR error, and succeeds on retry over storedBytes', testScannedOcrAndRetry);

  it('sets firstPageMetadataIncomplete flag when page 1 metadata is missing without failing', async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Parts');
    sheet.addRow(['رقم الصنف', 'اسم الصنف', 'النوع', 'نقدي']);
    sheet.addRow(['X-1', 'فلتر هواء نيسان صني', 'DL', '12.000']);
    const buf = new Uint8Array(await wb.xlsx.writeBuffer());
    const extracted = await extractParts({ fileType: 'Excel', filename: 'no-meta.xlsx', bytes: buf });
    expect(extractFirstPageMetadata(extracted.pages).firstPageMetadataIncomplete).toBe(true);
    const normalized = deduplicateRows('cat-no-meta', normalizeColumns(extracted.pages));
    expect(await saveExtractedParts('cat-no-meta', 'sup-1', normalized, new PartRepository())).toBe(1);
  });

  it('processes 2,545-row catalog well within 5-minute p95 budget', async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Bulk');
    sheet.addRow(['شركة السرعة - 2026-03-01']);
    sheet.addRow(['رقم الصنف', 'اسم الصنف', 'الرقم الأصلي', 'الشركة', 'نقدي']);
    for (let i = 1; i <= 2545; i += 1) {
      sheet.addRow([`P-${i}`, `طرمبة ماء تويوتا كورولا ${i}`, `565002W${i}`, 'MOBIS', '18.500']);
    }
    const bytes = new Uint8Array(await wb.xlsx.writeBuffer());
    const started = Date.now();
    const extracted = await extractParts({ fileType: 'Excel', filename: 'bulk-2545.xlsx', bytes });
    const rows = deduplicateRows('cat-bulk', normalizeColumns(extracted.pages));
    const count = await saveExtractedParts('cat-bulk', 'sup-bulk', rows);
    await indexCatalog('cat-bulk');
    expect(count).toBe(2545);
    expect(Date.now() - started).toBeLessThan(15_000);
    expect((await countPartsByCatalogs(['cat-bulk'])).get('cat-bulk')).toBe(2545);
  });
});
