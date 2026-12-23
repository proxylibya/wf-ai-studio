import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CatalogRepository,
  adminUpdateCatalogMetadata,
  createCatalogStorage,
  runCatalogExtractionPipeline,
  uploadCatalog,
} from '../../modules/catalogs/index';
import {
  disentangleNormalizedRow,
  extractFirstPageMetadata,
  inspectPdfHeaderSignals,
  isValidExplicitOem,
  type RawExtractedPage,
} from '../../modules/extract/index';
import {
  linkSupplierIdentitySignals,
  matchSupplierByFingerprintOrPhones,
  upsertSupplierByName,
} from '../../modules/suppliers/index';

const ASSETS_DIR = path.join(process.cwd(), 'public/assets/aistudio');

function loadPdfBytes(filename: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(ASSETS_DIR, filename)));
}

function listRealSamplePdfs(): string[] {
  return fs
    .readdirSync(ASSETS_DIR)
    .filter((f) => f.toLowerCase().endsWith('.pdf'))
    .sort();
}

function buildMetaFromSignals(filename: string, signals: Awaited<ReturnType<typeof inspectPdfHeaderSignals>>) {
  const pages: RawExtractedPage[] = [];
  if (signals.firstPage) pages.push(signals.firstPage);
  if (signals.lastPageFooterLines.length > 0) {
    pages.push({ pageNumber: 2, lines: [], footerLines: signals.lastPageFooterLines, rows: [], usedOcr: false });
  }
  return extractFirstPageMetadata(pages, {
    filename,
    pdfInfo: signals.pdfInfo,
    headerFingerprint: signals.headerFingerprint,
    headerPhones: signals.headerPhones,
    headerGarbled: signals.headerGarbled,
    hasHeaderImage: signals.hasHeaderImage,
  });
}

function clearMemoryState(): void {
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarProcessingTasks?.clear();
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarObjectStorage?.clear();
}

describe('Golden 20-PDF Stage 1 metadata & date invariants', () => {
  it('extracts a valid issuedAt date on all 20 real sample PDFs without crashing', async () => {
    const files = listRealSamplePdfs();
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const file of files) {
      const signals = await inspectPdfHeaderSignals(loadPdfBytes(file));
      const meta = buildMetaFromSignals(file, signals);
      expect(meta.issuedAt, `missing issuedAt for ${file}`).not.toBeNull();
      expect(meta.rawSupplierName).not.toBe('مورد غير محدد');
    }
  }, 60000);

  it('extracts clean text suppliers and strips leading short ASCII codes', async () => {
    const files = [
      '01_b3dea7c0.pdf',
      '03_bc6b282e.pdf',
      '04_b744fee8.pdf',
      '06_a215f8e4.pdf',
      '________________________________4d6a68c5.pdf',
    ];
    for (const file of files) {
      const signals = await inspectPdfHeaderSignals(loadPdfBytes(file));
      const meta = buildMetaFromSignals(file, signals);
      expect(meta.rawSupplierName, `expected clean supplier for ${file}`).not.toBeNull();
      expect(meta.rawSupplierName?.startsWith('ZR '), `unexpected ZR prefix in ${file}`).toBe(false);
    }
  }, 30000);

  it('handles banner, PUA, control-char, and full-image PDFs without guessing fake brand names', async () => {
    const zpro = buildMetaFromSignals(
      '___________Z-PRO_25-6-2026_06d83544.pdf',
      await inspectPdfHeaderSignals(loadPdfBytes('___________Z-PRO_25-6-2026_06d83544.pdf')),
    );
    expect(zpro.headerImageDetected).toBe(true);
    expect(zpro.headerFingerprint).toBeTruthy();
    expect(zpro.rawSupplierName).toBeNull();

    const pua = buildMetaFromSignals(
      '________-3_32383ecd.pdf',
      await inspectPdfHeaderSignals(loadPdfBytes('________-3_32383ecd.pdf')),
    );
    expect(pua.headerGarbled).toBe(true);
    expect(pua.rawSupplierName).not.toBe('KTF');
    expect(pua.issuedAt?.toISOString().slice(0, 10)).toBe('2026-06-17');

    const ctrl = buildMetaFromSignals(
      '02_554ddc20.pdf',
      await inspectPdfHeaderSignals(loadPdfBytes('02_554ddc20.pdf')),
    );
    expect(ctrl.rawSupplierName ?? '').not.toContain('\u0001');

    const raster = buildMetaFromSignals(
      '_____________________________334c59f7.pdf',
      await inspectPdfHeaderSignals(loadPdfBytes('_____________________________334c59f7.pdf')),
    );
    expect(raster.issuedAt?.toISOString().slice(0, 10)).toBe('2026-06-28');
    expect(raster.firstPageMetadataIncomplete).toBe(true);
  }, 30000);
});

describe('Layer 0 supplier memory, early Stage 1 persistence, and OEM/price hygiene', () => {
  beforeEach(clearMemoryState);

  it('matches linked header fingerprint and Libyan phone numbers in Layer 0', async () => {
    const bannerSignals = await inspectPdfHeaderSignals(loadPdfBytes('05_1285e62f.pdf'));
    const alqimma = await upsertSupplierByName('شركة القمة الدولية لقطع غيار السيارات');
    expect(alqimma).not.toBeNull();
    if (!alqimma) return;
    await linkSupplierIdentitySignals(alqimma.id, { headerFingerprint: bannerSignals.headerFingerprint });
    const fpMatch = await matchSupplierByFingerprintOrPhones({ headerFingerprint: bannerSignals.headerFingerprint });
    expect(fpMatch?.source).toBe('header-fingerprint');
    expect(fpMatch?.supplier.name).toBe(alqimma.name);

    const barariSignals = await inspectPdfHeaderSignals(
      loadPdfBytes('_______________________647d9bf7_b13b_45fd_9a79_af81db36c448_88721bc2.pdf'),
    );
    expect(barariSignals.headerPhones.length).toBeGreaterThan(0);
    const barari = await upsertSupplierByName('شركة البراري');
    if (!barari) return;
    await linkSupplierIdentitySignals(barari.id, { headerPhones: barariSignals.headerPhones });
    const phoneMatch = await matchSupplierByFingerprintOrPhones({ headerPhones: barariSignals.headerPhones });
    expect(phoneMatch?.source).toBe('phone-match');
    expect(phoneMatch?.supplier.name).toBe(barari.name);
  }, 30000);
});

describe('Early Stage 1 persistence and admin Layer 0 learning', () => {
  beforeEach(clearMemoryState);

  it('persists Stage 1 metadata even when Stage 2 fails, and admin update teaches Layer 0', async () => {
    const repo = new CatalogRepository();
    const storage = createCatalogStorage();
    const bytes = loadPdfBytes('_____________________________334c59f7.pdf');
    const uploaded = await uploadCatalog(
      { userId: 'u-stage1', filename: 'raster.pdf', mimeType: 'application/pdf', bytes },
      { repo, storage },
    );
    expect(uploaded.ok).toBe(true);
    if (!uploaded.ok) return;

    await expect(
      runCatalogExtractionPipeline(uploaded.task, repo, storage, {
        ocrRunner: async () => {
          throw new Error('تعذر تشغيل OCR في الاختبار');
        },
      }),
    ).rejects.toThrow();

    const afterFail = await repo.findById(uploaded.catalog.id);
    expect(afterFail?.status).toBe('failed');
    expect(afterFail?.issuedAt?.toISOString().slice(0, 10)).toBe('2026-06-28');
    expect(afterFail?.firstPageMetadataIncomplete).toBe(true);
    expect(afterFail?.supplierId).toBeNull();

    const bannerBytes = loadPdfBytes('05_1285e62f.pdf');
    const bannerSig = await inspectPdfHeaderSignals(bannerBytes);
    await repo.saveStageOneMetadata(uploaded.catalog.id, {
      supplierId: null,
      issuedAt: afterFail?.issuedAt ?? null,
      firstPageMetadataIncomplete: true,
      headerFingerprint: bannerSig.headerFingerprint,
      headerPhones: bannerSig.headerPhones,
      supplierSource: null,
      issuedAtSource: 'pdf-info',
      supplierWarning: 'صورة ترويسة',
    });
    const learned = await adminUpdateCatalogMetadata(uploaded.catalog.id, { supplierName: 'شركة القمة' }, repo);
    expect(learned.ok).toBe(true);
    const autoMatch = await matchSupplierByFingerprintOrPhones({ headerFingerprint: bannerSig.headerFingerprint });
    expect(autoMatch?.source).toBe('header-fingerprint');
  }, 30000);
});

describe('OEM spec validation and zero/dummy price flags', () => {
  it('rejects non-OEM specs and flags zero/dummy prices without dropping rows', () => {
    const invalidSpecs = ['0.25', 'STD', '12V55W', '12V6055W', '12V21/5W', '21W/5W', '55W12V', '90/100W', '12V', '200*100*45', 'UNIVIRSAL', 'PORTER', 'MOBIS', 'احمر امريكي', 'اللون ابيض', '+_'];
    for (const token of invalidSpecs) {
      expect(isValidExplicitOem(token), `should reject OEM spec: ${token}`).toBe(false);
    }
    expect(isValidExplicitOem('56500-B9500')).toBe(true);
    expect(isValidExplicitOem('04465-02220')).toBe(true);

    const row = disentangleNormalizedRow(
      {
        pageNumber: 1,
        rowNumber: 2,
        itemNumber: '101',
        itemName: 'لمبة أمامية إلنترا 2015',
        carModel: '',
        originalNumber: '12V55W',
        type: 'كوري',
        priceCandidates: [{ label: 'نقدي', rawValue: '1' }],
      },
      0,
    );
    expect(row.originalNumber).toBe('');
    expect(row.flags).toContain('INVALID_OEM_SPEC');
    expect(row.flags).toContain('SUSPICIOUS_ZERO_OR_DUMMY_PRICE');
    expect(row.carModel).toContain('النترا');
    expect(row.type).toBe('كوري');
  });
});
