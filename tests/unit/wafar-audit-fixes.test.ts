import { describe, expect, it } from 'vitest';
import { validateUploadFile } from '../../modules/catalogs/index';
import {
  deduplicateRows,
  disentangleNormalizedRow,
  extractFirstPageMetadata,
  normalizeColumns,
} from '../../modules/extract/index';
import { normalizePrice, sanitizeSearchQueryForViewer, toGuestPartRow } from '../../modules/parts/index';
import { handleRepositoryFallback, isMemoryFallbackEnabled } from '../../shared/db-fallback';
import { setEnvOverrideForTests } from '../../shared/env';
import { createLogger } from '../../shared/logger';
import { parsePositiveLibyanPrice } from '../../shared/price-parser';

describe('Wafar audit fixes regression coverage', () => {
  it('binds رقم القطعة to originalNumber and never to price (B-01)', () => {
    const rows = normalizeColumns([
      {
        pageNumber: 1,
        lines: [],
        rows: [
          ['رقم الصنف', 'اسم الصنف', 'رقم القطعة', 'النوع', 'سعر القطعة'],
          ['101', 'فلتر هواء هيونداي', '28113-2H000', 'MOBIS', '45.000'],
        ],
        usedOcr: false,
      },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.originalNumber).toBe('28113-2H000');
    expect(rows[0]?.priceCandidates).toHaveLength(1);
    expect(rows[0]?.priceCandidates[0]?.rawValue).toBe('45.000');
  });

  it('rejects OEM/part codes and zero prices across both parsers (B-01, B-08)', () => {
    for (const bad of ['86585-3K710', '96286860A', '0', '0.000', '-10', 'ABC123']) {
      expect(parsePositiveLibyanPrice(bad).amount).toBeNull();
      expect(normalizePrice([{ label: 'السعر', rawValue: bad }]).pricePrimary).toBeNull();
      const d = disentangleNormalizedRow(
        {
          pageNumber: 1,
          rowNumber: 1,
          itemNumber: '1',
          itemName: 'قطعة اختبار',
          carModel: '',
          originalNumber: '',
          type: '',
          priceCandidates: [{ label: 'السعر', rawValue: bad }],
        },
        0,
      );
      expect(d.pricePrimary).toBeNull();
    }
    expect(normalizePrice([{ label: 'نقدي', rawValue: '45.000' }]).pricePrimary).toBe('45.000');
    expect(normalizePrice([{ label: 'نقدي', rawValue: '1,250.50 د.ل' }]).pricePrimary).toBe('1250.500');
  });
});

describe('Wafar fallback gate and metadata guards', () => {
  it('enforces explicit memory fallback gate and rethrows when disabled (B-04)', () => {
    const logger = createLogger('test-fallback');
    setEnvOverrideForTests({ NODE_ENV: 'production', ALLOW_MEMORY_FALLBACK: 'false' });
    try {
      expect(isMemoryFallbackEnabled()).toBe(false);
      expect(() => handleRepositoryFallback(logger, 'test.op', new Error('ECONNREFUSED'))).toThrow('ECONNREFUSED');
    } finally {
      setEnvOverrideForTests(null);
    }
    setEnvOverrideForTests({ NODE_ENV: 'development', ALLOW_MEMORY_FALLBACK: 'true' });
    try {
      expect(isMemoryFallbackEnabled()).toBe(true);
      expect(() => handleRepositoryFallback(logger, 'test.op', new Error('offline'))).not.toThrow();
    } finally {
      setEnvOverrideForTests(null);
    }
  });

  it('rejects street/landmark addresses while preserving compound company names (B-06, B-17)', () => {
    const addrMeta = extractFirstPageMetadata([
      {
        pageNumber: 1,
        lines: [
          'طرابلس / السرّاج بالقرب من مسجد الرحمة . رقم 500',
          'رقم الصنف | اسم الصنف | نقدي',
        ],
        rows: [],
        usedOcr: false,
      },
    ]);
    expect(addrMeta.rawSupplierName).toBeNull();
    expect(addrMeta.firstPageMetadataIncomplete).toBe(true);

    const compoundMeta = extractFirstPageMetadata([
      {
        pageNumber: 1,
        lines: [
          'شركة القمة - الوكيل الحصري لقطع الغيار',
          '2026-06-25',
          'رقم الصنف | اسم الصنف | نقدي',
        ],
        rows: [],
        usedOcr: false,
      },
    ]);
    expect(compoundMeta.rawSupplierName).toBe('شركة القمة - الوكيل الحصري لقطع الغيار');
  });
});

describe('Wafar dedup, filename safety, and Rule 9 privacy', () => {
  it('deduplicates by row content and preserves multi-cell rows starting with صفحة (B-11, B-12)', () => {
    const rows = normalizeColumns([
      {
        pageNumber: 1,
        lines: [],
        rows: [
          ['رقم الصنف', 'اسم الصنف', 'الرقم الأصلي', 'النوع', 'نقدي'],
          ['10', 'فلتر زيت هيونداي', '26300-35505', 'MOBIS', '15.000'],
          ['10', 'فلتر زيت هيونداي', '26300-35505', 'MOBIS', '15.000'],
          ['صفحة', 'طرمبة ماء تويوتا', '16100-09440', 'OEM', '85.000'],
        ],
        usedOcr: false,
      },
    ]);
    const unique = deduplicateRows('cat-1', rows);
    expect(unique).toHaveLength(2);
    expect(unique[1]?.itemName).toBe('طرمبة ماء تويوتا');
  });

  it('truncates filenames by Unicode code point without breaking emojis (B-14)', () => {
    const pdfMagic = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const emojiName = `${'أ'.repeat(175)}🎌_${'ب'.repeat(20)}.pdf`;
    const res = validateUploadFile({ filename: emojiName, mimeType: 'application/pdf', bytes: pdfMagic });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/.test(res.normalizedFilename)).toBe(false);
    }
  });

  it('strips all price fields and price filters for guests (Rule 9)', () => {
    const sanitized = sanitizeSearchQueryForViewer(
      { q: 'فلتر', supplier: [], sort: 'pricePrimary', dir: 'asc', minPrice: '10', maxPrice: '90', page: 1, pageSize: 20 },
      'guest',
    );
    expect(sanitized.minPrice).toBeUndefined();
    expect(sanitized.maxPrice).toBeUndefined();
    expect(sanitized.sort).toBe('createdAt');
    const guestRow = toGuestPartRow({
      id: 'p1',
      catalogId: 'c1',
      supplierId: 's1',
      itemNumber: '1',
      itemName: 'فلتر',
      carModel: 'النترا',
      originalNumber: '26300-35505',
      type: 'MOBIS',
      pricePrimary: '25.000',
      priceSecondaryAmount: '30.000',
      priceSecondaryLabel: 'مصرف',
      supplierName: 'النور',
      family: 'filters',
      createdAt: new Date(),
    });
    expect('pricePrimary' in guestRow).toBe(false);
    expect('priceSecondaryAmount' in guestRow).toBe(false);
  });
});
