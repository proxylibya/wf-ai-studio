import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  adminUpdateCatalogMetadata,
  CatalogRepository,
  claimAndProcessPendingCatalogTask,
  type CatalogStorage,
  uploadCatalog,
} from '../../modules/catalogs/index';
import {
  assessPageTextQuality,
  cropPdfHeaderFooterPdf,
  extractFirstPageMetadata,
  extractParts,
  extractPdfDocMetadata,
  extractPdfPageSlice,
} from '../../modules/extract/index';
import { PartRepository } from '../../modules/parts/index';
import { getEnv, setEnvOverrideForTests } from '../../shared/env';

const ASSETS_DIR = path.join(process.cwd(), 'public/assets/aistudio');

function findAssetBySuffix(suffix: string): Uint8Array {
  const match = fs.readdirSync(ASSETS_DIR).find((name) => name.endsWith(suffix));
  if (!match) throw new Error(`Missing test PDF fixture ending with ${suffix}`);
  return new Uint8Array(fs.readFileSync(path.join(ASSETS_DIR, match)));
}

async function readPdfPage1Text(bytes: Uint8Array): Promise<string> {
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: false, disableFontFace: true });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((item) => ('str' in item ? String(item.str) : '')).join(' ');
  } finally {
    await task.destroy();
  }
}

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

function resetInMemoryStores() {
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarProcessingTasks?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarSearchIndexedCatalogs?.clear();
}

describe('P2 hybrid OCR routing and pdf-lib cropping', () => {
  beforeEach(resetInMemoryStores);

  it('flags all 6 broken-font Template A PDFs for OCR while passing all 5 clean-text PDFs', async () => {
    const templateASuffixes = ['88721bc2.pdf', 'ca1f7093.pdf', 'a29a922e.pdf', 'f5f343ce.pdf', 'c50c2e3e.pdf', '791eaed3.pdf'];
    for (const suffix of templateASuffixes) {
      const q = assessPageTextQuality(await readPdfPage1Text(findAssetBySuffix(suffix)));
      expect(q.isAcceptable, `Expected Template A ${suffix} to fail quality check`).toBe(false);
      expect(q.garbledNonAsciiRatio).toBeGreaterThan(0.25);
    }
    const cleanSuffixes = ['05_1285e62f.pdf', '06d83544.pdf', '4d6a68c5.pdf', 'a215f8e4.pdf', '0b95916c.pdf'];
    for (const suffix of cleanSuffixes) {
      const q = assessPageTextQuality(await readPdfPage1Text(findAssetBySuffix(suffix)));
      expect(q.isAcceptable, `Expected clean ${suffix} to pass quality check`).toBe(true);
    }
  });

  it('crops header/footer strips via pdf-lib and recovers PDF Info dates across Template A PDFs', async () => {
    const expectedDates: Record<string, string> = {
      '88721bc2.pdf': '2026-06-28',
      'ca1f7093.pdf': '2026-01-27',
      'a29a922e.pdf': '2026-06-20',
      'f5f343ce.pdf': '2026-06-08',
      'c50c2e3e.pdf': '2026-06-25',
      '791eaed3.pdf': '2026-06-25',
    };
    for (const [suffix, dateStr] of Object.entries(expectedDates)) {
      const info = await extractPdfDocMetadata(findAssetBySuffix(suffix));
      expect(info?.creationDate?.toISOString().slice(0, 10)).toBe(dateStr);
    }
    const sample = findAssetBySuffix('c50c2e3e.pdf');
    const cropped = await cropPdfHeaderFooterPdf(sample);
    const croppedDoc = await PDFDocument.load(cropped);
    expect(croppedDoc.getPageCount()).toBe(2);
    expect(croppedDoc.getPage(0).getCropBox().height).toBeLessThan(350);
    expect(croppedDoc.getPage(1).getCropBox().height).toBeLessThan(200);
    expect((await PDFDocument.load(await extractPdfPageSlice(sample, [1]))).getPageCount()).toBe(1);
  });
});

describe('P2 6-layer metadata validation and admin override', () => {
  beforeEach(resetInMemoryStores);

  it('enforces Layer 6 rejection of reversed Arabic, generic titles, addresses, and ERP noise', () => {
    const meta = extractFirstPageMetadata(
      [{
        pageNumber: 1,
        lines: ['ديدجلا رادجلا ةكرش', 'كشف أسعار - MOBIS', 'طرابلس - السواني - شارع الكنيسة 0914340505', 'رقم الصنف | اسم الصنف | نقدي'],
        footerLines: ['ت. الطباعة : 25/06/2026'],
        rows: [],
        usedOcr: false,
        hasHeaderImage: true,
      }],
      {
        filename: '_______________________________MOBIS_c50c2e3e.pdf',
        pdfInfo: { title: 'D:\\MOSTANAD\\report_printer\\kshf_asnaf_price.fr3', author: 'H3JE 5(-J', creationDate: new Date('2026-06-25T10:00:00.000Z'), modDate: null },
      },
    );
    expect(meta.rawSupplierName).toBeNull();
    expect(meta.rejectedTitleCandidate).toBe('كشف أسعار');
    expect(meta.issuedAt?.toISOString().slice(0, 10)).toBe('2026-06-25');
    expect(meta.issuedAtSource).toBe('footer-scan');
    expect(meta.firstPageMetadataIncomplete).toBe(true);
  });

  it('marks filename fallback as low-confidence incomplete and prefers Layer 2 cropped header OCR', async () => {
    const slice = await extractPdfPageSlice(findAssetBySuffix('c50c2e3e.pdf'), [1]);
    const extracted = await extractParts({
      fileType: 'PDF',
      filename: 'كشف_اسعار_شركة_البراري_25_06_2026.pdf',
      bytes: slice,
      ocrRunner: async () => 'رقم الصنف | اسم الصنف | الرقم الأصلي | الشركة | نقدي\nB-10 | فلتر زيت كيا | 26300-35505 | MOBIS | 15.000',
      headerMetadataOcrRunner: async () => ({ supplierName: 'شركة البراري لقطع غيار السيارات', issuedAt: '2026-06-25', confidence: 0.91 }),
    });
    const metaLayer2 = extractFirstPageMetadata(extracted.pages, extracted);
    expect(metaLayer2.rawSupplierName).toBe('شركة البراري لقطع غيار السيارات');
    expect(metaLayer2.supplierSource).toBe('header-image-ocr');
    expect(metaLayer2.issuedAt?.toISOString().slice(0, 10)).toBe('2026-06-25');
    expect(metaLayer2.firstPageMetadataIncomplete).toBe(false);
    const metaBareBrand = extractFirstPageMetadata([{ pageNumber: 1, lines: ['رقم الصنف | اسم الصنف | نقدي'], rows: [], usedOcr: false }], { filename: 'Z-PRO_25-6-2026_06d83544.pdf' });
    expect(metaBareBrand.rawSupplierName).toBeNull();
    expect(metaBareBrand.supplierSource).toBeNull();
    expect(metaBareBrand.issuedAtSource).toBe('filename-fallback');
    expect(metaBareBrand.firstPageMetadataIncomplete).toBe(true);
    const metaLayer5 = extractFirstPageMetadata([{ pageNumber: 1, lines: ['رقم الصنف | اسم الصنف | نقدي'], rows: [], usedOcr: false }], { filename: 'كشف_اسعار_شركة_البراري_25_06_2026.pdf' });
    expect(metaLayer5.supplierSource).toBe('filename-fallback');
    expect(metaLayer5.issuedAtSource).toBe('filename-fallback');
    expect(metaLayer5.firstPageMetadataIncomplete).toBe(true);
  });
});

describe('P2 fail-closed OCR and admin override', () => {
  beforeEach(resetInMemoryStores);

  it('fails closed on broken-font PDF when OCR is unavailable and supports admin manual metadata override', async () => {
    const slice = await extractPdfPageSlice(findAssetBySuffix('334c59f7.pdf'), [1]);
    setEnvOverrideForTests({ GEMINI_API_KEY: '' });
    try {
      expect(getEnv().GEMINI_API_KEY).toBe('');
      await expect(extractParts({ fileType: 'PDF', filename: 'scanned.pdf', bytes: slice })).rejects.toThrow(/OCR|الرؤية السحابية/);
    } finally {
      setEnvOverrideForTests(null);
    }
    const repo = new CatalogRepository();
    const storage = makeMemoryStorage();
    const uploaded = await uploadCatalog(
      { userId: 'u-p2', filename: 'Z-PRO_25-6-2026.pdf', mimeType: 'application/pdf', bytes: slice },
      { repo, storage },
    );
    expect(uploaded.ok).toBe(true);
    if (!uploaded.ok) return;
    expect(uploaded.catalog.status).toBe('uploaded');
    expect(await claimAndProcessPendingCatalogTask(repo, storage, {
      ocrRunner: async () => 'رقم الصنف | اسم الصنف | الرقم الأصلي | الشركة | نقدي\nZ-1 | مساعد أمامي | 54650-2H000 | MANDO | 120.000',
      headerMetadataOcrRunner: async () => null,
    })).toBe(true);
    const updated = await adminUpdateCatalogMetadata(uploaded.catalog.id, { supplierName: 'شركة العربي الدولية لقطع الغيار', issuedAt: '2026-06-25' });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.data.after.firstPageMetadataIncomplete).toBe(false);
      expect(updated.data.after.issuedAt?.toISOString().slice(0, 10)).toBe('2026-06-25');
      expect((await new PartRepository().findActiveSummariesByIds([])).length).toBe(0);
    }
  });
});
