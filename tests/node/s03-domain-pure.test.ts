import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessPageTextQuality,
  deduplicateRows,
  extractFirstPageMetadata,
  normalizeColumns,
  type RawExtractedPage,
} from '../../modules/extract/index';
import { assignFamily, normalizePrice, splitCarModelFromName } from '../../modules/parts/index';
import { normalizeSupplierName } from '../../modules/suppliers/index';

void test('normalizeSupplierName strips prefixes and edge punctuation without merging', () => {
  assert.equal(normalizeSupplierName('  شركة النور لقطع الغيار —  '), 'النور لقطع الغيار');
  assert.equal(normalizeSupplierName('مؤسسة الوفاق للبيع :'), 'الوفاق');
});

void test('splitCarModelFromName extracts model and keeps year range inside itemName', () => {
  const res = splitCarModelFromName('طرمبة ماء تويوتا كورولا 2018-2022');
  assert.equal(res.carModel, 'تويوتا كورولا');
  assert.equal(res.itemName, 'طرمبة ماء 2018-2022');

  const noModel = splitCarModelFromName('فلتر زيت اصلي 2020');
  assert.equal(noModel.carModel, null);
  assert.equal(noModel.itemName, 'فلتر زيت اصلي 2020');
});

void test('assignFamily maps parts to all 6 PART_FAMILIES', () => {
  assert.equal(assignFamily('قماش فرامل أمامي'), 'brakes');
  assert.equal(assignFamily('فلتر هواء'), 'filters');
  assert.equal(assignFamily('بطارية 70 أمبير'), 'batteries');
  assert.equal(assignFamily('طرمبة ماء رديتر'), 'cooling');
  assert.equal(assignFamily('مساعد خلفي'), 'suspension');
  assert.equal(assignFamily('بوجي إشعال'), 'engine');
});

void test('normalizePrice enforces PriceRank, 3 decimals, and rejects foreign currency', () => {
  const ranked = normalizePrice([
    { label: 'مصرف', rawValue: '25.5' },
    { label: 'نقدي', rawValue: '22' },
  ]);
  assert.equal(ranked.pricePrimary, '22.000');
  assert.equal(ranked.priceSecondaryAmount, '25.500');
  assert.equal(ranked.priceSecondaryLabel, 'مصرف');

  const pieceRank = normalizePrice([
    { label: 'سعر الجملة', rawValue: '100' },
    { label: 'سعر القطعة', rawValue: '125.25' },
  ]);
  assert.equal(pieceRank.pricePrimary, '125.250');
  assert.equal(pieceRank.priceSecondaryAmount, '100.000');
  assert.equal(pieceRank.priceSecondaryLabel, 'الجملة');

  const foreign = normalizePrice([
    { label: 'السعر', rawValue: '$15.50' },
    { label: 'دولار', rawValue: '20 USD' },
  ]);
  assert.equal(foreign.pricePrimary, null);
  assert.equal(foreign.priceSecondaryAmount, null);
});

void test('assessPageTextQuality detects readable Arabic vs broken ToUnicode/scanned pages', () => {
  assert.equal(assessPageTextQuality('رقم الصنف | اسم الصنف | طرمبة ماء تويوتا كورولا | 15.500').isAcceptable, true);
  assert.equal(assessPageTextQuality('').isAcceptable, false);
  const broken = '\uE001\uE002\uE003\uFFFD\uE004\uE005\uE006\uE007\uE008\uE009'.repeat(4);
  assert.equal(assessPageTextQuality(broken).isAcceptable, false);
});

void test('normalizeColumns handles 11-file-evidence patterns and deduplicates by file+page+row', () => {
  const pages: RawExtractedPage[] = [
    {
      pageNumber: 1,
      usedOcr: false,
      lines: ['شركة النور - 2026-03-01'],
      rows: [
        ['سعر البيع', 'البيان', 'رقم الصنف'],
        ['40.000', 'فلتر زيت كيا سيراتو | 2630035505', 'K-10'],
        ['', '', ''],
        ['الإجمالي', '1', ''],
      ],
    },
    {
      pageNumber: 2,
      usedOcr: false,
      lines: [],
      rows: [
        ['سعر الخاص', 'الشركة/البلد', 'اسم الصنف', 'رقم الصنف'],
        ['55.000', 'MOBIS / كوريا', 'رديتر ماء هيونداي النترا', 'H-20'],
      ],
    },
  ];
  const meta = extractFirstPageMetadata(pages);
  assert.equal(meta.rawSupplierName, 'شركة النور');
  assert.equal(normalizeSupplierName(meta.rawSupplierName ?? ''), 'النور');
  assert.equal(meta.firstPageMetadataIncomplete, false);

  const normalized = normalizeColumns(pages);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0]?.originalNumber, '2630035505');
  assert.equal(normalized[1]?.type, 'MOBIS - كوريا');

  const duped = deduplicateRows('cat-1', [...normalized, normalized[0] as NonNullable<typeof normalized[0]>]);
  assert.equal(duped.length, 2);
});
