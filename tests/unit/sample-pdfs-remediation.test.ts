import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createPdfPageSlicer } from '../../modules/extract/parsers/pdf-cropper';
import { runOcrForPendingPages } from '../../modules/extract/parsers/pdf-ocr-batch';
import { EXTRACTION_LIMITS } from '../../shared/constants';
import { resetEnvCacheForTests, setEnvOverrideForTests } from '../../shared/env';
import {
  decodePrintPdfText,
  disentangleForPersistence,
  extractFirstPageMetadata,
  isValidExplicitOem,
  joinCellTokensRtl,
  type RawExtractedPage,
} from '../../modules/extract/index';
import { classifyHeaderCell, inferBlankMiddleColumns, type ColumnBinding } from '../../modules/extract/domain/header-detector';
import { extractFromFilenameFallback } from '../../modules/extract/domain/metadata-layers';
import { assignFamily } from '../../modules/parts/domain/family';
import { toGuestPartRow, type PartSearchRawRow } from '../../modules/parts/domain/price-dto';
import { extractLibyanCarAndNotes } from '../../shared/libyan-car-catalog';

interface SampleManifest {
  totalFiles: number;
  files: Array<{ order: number; canonicalName: string; sourceAssetPath: string; md5: string }>;
}

const MANIFEST_PATH = path.join(process.cwd(), 'sample-pdfs', 'manifest.json');

describe('Phase 6 — Manifest SSOT & supplier/Bidi remediation gates', () => {
  it('verifies all 19 canonical PDFs listed in sample-pdfs/manifest.json exist on disk', () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as SampleManifest;
    expect(manifest.totalFiles).toBe(19);
    expect(manifest.files).toHaveLength(19);
    for (const entry of manifest.files) {
      expect(fs.existsSync(path.join(process.cwd(), 'sample-pdfs', entry.canonicalName))).toBe(true);
    }
  });

  it('prevents UUID, emoji, diacritics, and noise leakage in filename fallback', () => {
    const barari = extractFromFilenameFallback('كشف_اسعار_شركة_البراري_647d9bf7_b13b_45fd_9a79_af81db36c448.pdf');
    expect(barari.supplier).toBe('شركة البراري');
    const mutawakil = extractFromFilenameFallback('كشف_شركة_المتوكل_الجديد_بتاريخ_08_06_2026.pdf');
    expect(mutawakil.supplier).not.toMatch(/بتاريخ|كشف|2026/);
    const muharikat = extractFromFilenameFallback('مٌحرّكات_المُتوسّط_كشف_الياباني🎌.pdf');
    expect(muharikat.supplier ?? '').not.toMatch(/🎌|الياباني|كشف/);
    const arabi = extractFromFilenameFallback('كشف العربي Z-PRO 25-6-2026.pdf');
    expect(arabi.supplier ?? '').not.toMatch(/Z-?PRO|MOBIS|HI-?Q/i);
  });

  it('prefers Arabic supplier name over Latin header line on page 1', () => {
    const page: RawExtractedPage = {
      pageNumber: 1,
      lines: ['BOURG ALKHAIR', 'محلات برج الخير', 'رقم الصنف | اسم الصنف | السعر'],
      rows: [],
      usedOcr: false,
    };
    expect(extractFirstPageMetadata([page], { filename: '02-bourg-alkhair.pdf' }).rawSupplierName).toBe('محلات برج الخير');
  });

  it('leaves unmapped PUA segments untouched and joins hyphenated Latin runs cleanly', () => {
    expect(decodePrintPdfText('\uF299\uF2AA\uF2BB')).toBe('\uF299\uF2AA\uF2BB');
    expect(joinCellTokensRtl([
      { str: 'AUTO', x: 100, y: 500, width: 28, fontSize: 10 },
      { str: '-', x: 129, y: 500, width: 4, fontSize: 10 },
      { str: 'HTT', x: 134, y: 500, width: 22, fontSize: 10 },
    ])).toBe('AUTO-HTT');
  });
});

describe('Phase 6 — Header, OEM, field cleaning, family, and R6 price gate', () => {
  it('recognizes extended header synonyms and blank-middle brand inference', () => {
    expect(classifyHeaderCell('الرقم القطعة')).toBe('originalNumber');
    expect(classifyHeaderCell('سعر الجملة')).toBe('price');
    expect(classifyHeaderCell('سعر القطعة')).toBe('price');
    const bindings: ColumnBinding[] = [
      { index: 0, bucket: 'itemNumber', headerLabel: 'رقم الصنف' },
      { index: 1, bucket: 'itemName', headerLabel: 'البيان' },
      { index: 2, bucket: 'ignore', headerLabel: '' },
      { index: 3, bucket: 'price', headerLabel: 'سعر البيع' },
    ];
    const samples = [['1', 'فلتر', 'LSODS', '10'], ['2', 'فرامل', 'AUTO-Q', '20'], ['3', 'سير', 'Z-PRO', '30']];
    expect(inferBlankMiddleColumns(bindings, samples)[2]?.bucket).toBe('type');
  });

  it('rejects engine codes and direction specs as OEMs', () => {
    const rejected = [
      '4G63', '4G64', '4G13', '4G18', '4G32', 'G4GC', 'G4FC', 'D4CB', 'D4BH', '4A202', '4B11',
      'L200', 'LEFT', 'RIGHT', 'UP', 'DOWN', 'LH+RH', 'L+R', 'L/R', 'R/L', 'L.H', 'R.H', 'STD', 'FR=RR',
    ];
    for (const token of rejected) {
      expect(isValidExplicitOem(token, { allowFourDigit: false }), token).toBe(false);
    }
  });

  it('strips OEM/direction/brand from displayed itemName and tags ZERO_PRICE_IN_SOURCE', () => {
    const [row] = disentangleForPersistence([{
      pageNumber: 1, rowNumber: 376, itemNumber: '376', carModel: '', originalNumber: '', type: '',
      itemName: "مقص امامي لانسر LH VALEO '22453-3CGA2'",
      priceCandidates: [{ label: 'نقدي', rawValue: '0.000' }, { label: 'مصرف', rawValue: '45.000' }],
    }]);
    expect(row?.originalNumber).toBe('22453-3CGA2');
    expect(row?.itemName).not.toMatch(/22453-3CGA2|\bLH\b|\bVALEO\b/i);
    expect(row?.carModel).toBe('لانسر');
    expect(row?.type).toBe('VALEO');
    expect(row?.pricePrimary).toBe('45.000');
    expect(row?.flags).toContain('ZERO_PRICE_IN_SOURCE');
    expect(row?.flags).not.toContain('SUSPICIOUS_ZERO_OR_DUMMY_PRICE');
    expect(extractLibyanCarAndNotes('فرامل لانسير 2012').baseCarModel).toBe('لانسر');
  });

  it('classifies across all 6 families and hides both price fields from guests (R6)', () => {
    expect(assignFamily('فانوس امامي يمين')).toBe('batteries');
    expect(assignFamily('صدام خلفي النترا')).toBe('suspension');
    expect(assignFamily('قربة ماء راديتر')).toBe('cooling');
    expect(assignFamily('علبة فلتر هواء')).toBe('filters');
    expect(assignFamily('كليبر فرينو')).toBe('brakes');
    expect(assignFamily('شداد جنزير مكينة')).toBe('engine');
    const raw: PartSearchRawRow = {
      id: '00000000-0000-4000-8000-000000000001', catalogId: '00000000-0000-4000-8000-000000000002',
      supplierId: '00000000-0000-4000-8000-000000000003', itemNumber: 'A-1', itemName: 'فلتر زيت',
      carModel: 'النترا', originalNumber: '26300-35505', type: 'MOBIS', pricePrimary: '25.000',
      priceSecondaryAmount: '28.000', priceSecondaryLabel: 'مصرف', supplierName: 'شركة القمة الدولية',
      family: 'filters', createdAt: new Date('2026-12-23T00:00:00.000Z'),
    };
    const guest = toGuestPartRow(raw) as Record<string, unknown>;
    expect('pricePrimary' in guest || 'priceSecondaryAmount' in guest || 'priceSecondaryLabel' in guest).toBe(false);
  });
});

describe('Cloud OCR 200-page batching & single-load PDF slicing', () => {
  it('loads 21MB 52-page scanned PDF once via createPdfPageSlicer and slices valid 1-page PDFs', async () => {
    expect(EXTRACTION_LIMITS.MAX_CLOUD_OCR_PAGES).toBe(200);
    const bytes = new Uint8Array(fs.readFileSync(path.join(process.cwd(), 'sample-pdfs', '11-scanned-kashf-kamil.pdf')));
    const slicer = await createPdfPageSlicer(bytes);
    expect(slicer.pageCount).toBe(52);
    for (const pageNo of [1, 26, 52]) {
      const sliced = await slicer.slicePage(pageNo);
      expect((await PDFDocument.load(sliced)).getPageCount()).toBe(1);
    }
  });

  it('processes 52 pending pages in batches of 10 and preserves earlier batches if a later batch fails', async () => {
    const pending = Array.from({ length: 52 }, (_, i) => ({ pageNumber: i + 1, hasHeaderImage: i === 0, footerLines: [] }));
    const progress: number[] = [];
    const okRes = await runOcrForPendingPages(
      pending,
      new Uint8Array([1, 2, 3]),
      async ({ pageNumber }) => `P-${pageNumber} | فلتر زيت النترا | 25.000`,
      { hasCustomRunner: true, onProgress: (done) => progress.push(done) },
    );
    expect(okRes.pages.size).toBe(52);
    expect(okRes.skippedCount).toBe(0);
    expect(okRes.warning).toBeNull();
    expect(progress[progress.length - 1]).toBe(52);

    const partialRes = await runOcrForPendingPages(
      pending,
      new Uint8Array([1, 2, 3]),
      async ({ pageNumber }) => {
        if (pageNumber === 23) throw new Error('429 RESOURCE_EXHAUSTED');
        return `P-${pageNumber} | فلتر زيت النترا | 25.000`;
      },
      { hasCustomRunner: true },
    );
    expect(partialRes.pages.size).toBeGreaterThanOrEqual(20);
    expect(partialRes.skippedCount).toBe(52 - partialRes.pages.size);
    expect(partialRes.warning).toContain('جزئياً');
  });

  it('caps unassisted cloud OCR at 200 pages and warns cleanly instead of discarding the entire file', async () => {
    setEnvOverrideForTests({ GEMINI_API_KEY: 'test-key-only' });
    try {
      const pending = Array.from({ length: 205 }, (_, i) => ({ pageNumber: i + 1, hasHeaderImage: i === 0, footerLines: [] }));
      const res = await runOcrForPendingPages(
        pending,
        new Uint8Array([1, 2, 3]),
        async ({ pageNumber }) => `P-${pageNumber} | فرامل كوري | 40.000`,
        { hasCustomRunner: false },
      );
      expect(res.pages.size).toBe(200);
      expect(res.skippedCount).toBe(5);
      expect(res.warning).toContain('200');
    } finally {
      resetEnvCacheForTests();
      setEnvOverrideForTests(null);
    }
  });
});
