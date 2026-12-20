import assert from 'node:assert/strict';
import test from 'node:test';
import {
  disentangleNormalizedRow,
  extractFirstPageMetadata,
  extractGeometricTablePage,
  extractLibyanCarAndNotes,
  extractOemFromText,
  joinCellTokensRtl,
  normalizeArabicUnicode,
  normalizeDigitsAndSpaces,
} from '../../modules/extract/index';

void test('normalizes Arabic presentation ligatures and digits', () => {
  assert.equal(normalizeArabicUnicode('قائمة اﻷسعار'), 'قائمة الأسعار');
  assert.equal(normalizeDigitsAndSpaces('٢٠٢٦/٠٤/١٦\u0640\u0640'), '2026/04/16');
});

void test('reconstructs RTL Arabic cell reading order while preserving LTR chunks', () => {
  const joined = joinCellTokensRtl([
    { str: 'توسان', x: 300, y: 700, width: 30 },
    { str: 'اسطب', x: 350, y: 700, width: 30 },
    { str: 'اتشبولة', x: 400, y: 700, width: 40 },
    { str: '2E000', x: 220, y: 700, width: 30 },
    { str: '2008', x: 260, y: 700, width: 25 },
  ]);
  assert.equal(joined, 'اتشبولة اسطب توسان 2E000 2008');
});

void test('stitches wrapped description lines above and below the anchor row', () => {
  const tokens = [
    { str: 'مصرف', x: 47, y: 755, width: 33 },
    { str: 'نقدي', x: 119, y: 755, width: 22 },
    { str: 'الشركة', x: 201, y: 755, width: 32 },
    { str: 'المادة', x: 377, y: 755, width: 25 },
    { str: 'رقم الصنف', x: 511, y: 755, width: 51 },
    // Wrapped line above anchor
    { str: 'يد', x: 460, y: 732, width: 14 },
    { str: 'باب', x: 440, y: 732, width: 18 },
    { str: 'ستاركس', x: 380, y: 732, width: 36 },
    { str: '2010', x: 345, y: 732, width: 22 },
    // Anchor row in center
    { str: '37.1', x: 50, y: 725, width: 24 },
    { str: '35', x: 122, y: 725, width: 16 },
    { str: 'HAN-AUTO', x: 185, y: 725, width: 55 },
    { str: '19637', x: 518, y: 725, width: 35 },
    // Wrapped line below anchor
    { str: '4H100', x: 400, y: 716, width: 35 },
  ];
  const result = extractGeometricTablePage(tokens, null);
  const dataRow = result.page.rows[1];
  assert.ok(dataRow);
  assert.equal(dataRow[4], '19637');
  assert.equal(result.page.mergedCounts[1], 3);
  assert.ok(dataRow[3]?.includes('4H100'));
  assert.ok(dataRow[3]?.includes('ستاركس'));
});

void test('extracts OEM codes and ignores years, dimensions, and model codes', () => {
  assert.equal(extractOemFromText('اتشبولة اسطب توسان 2008 2E000').originalNumber, '2E000');
  assert.equal(extractOemFromText('اتشبولة اسطب جينسس 4Y100-93860').originalNumber, '4Y100-93860');
  assert.equal(extractOemFromText('شنقة 4PK860').originalNumber, '4PK860');
  assert.equal(extractOemFromText('برولي 16*14 0.50 SM5 2012 ABS GDI').originalNumber, '');
  assert.equal(extractOemFromText('اتشبولة بومبة بورتر 42000').originalNumber, '42000');
});

void test('extracts Libyan Arabic car spellings and technical notes', () => {
  const res = extractLibyanCarAndNotes('يد باب خارجية خلفية سحاب ستاركس 2010 يسار 4H100');
  assert.equal(res.carModel, 'ستاركس (2010)');
  assert.ok(res.technicalNotes.includes('يسار'));
  const elantra = extractLibyanCarAndNotes('باطني امامي لانترا 2008-2012 GDI بالقاعدة');
  assert.equal(elantra.carModel, 'النترا (2008-2012)');
  assert.ok(elantra.technicalNotes.includes('GDI'));
});

void test('disentangles 5-column row into 6+ fields and flags price ratio anomaly', () => {
  const row = disentangleNormalizedRow(
    {
      pageNumber: 73,
      rowNumber: 5,
      itemNumber: '10240',
      itemName: 'غطاء مبرد ماء 1.1',
      carModel: '',
      originalNumber: '',
      type: 'كورى KJC',
      priceCandidates: [
        { label: 'مصرف', rawValue: '75' },
        { label: 'نقدي', rawValue: '7' },
      ],
    },
    0,
  );
  assert.equal(row.type, 'كوري KJC');
  assert.ok(row.flags.includes('PRICE_RATIO_ANOMALY'));
  assert.equal(row.pricePrimary, '7.000');
  assert.equal(row.priceSecondaryAmount, '75.000');
});

void test('rejects generic title and flags header image supplier warning', () => {
  const meta = extractFirstPageMetadata([
    {
      pageNumber: 1,
      lines: ['تاريخ الطباعة : 16/04/2026', 'قائمة اﻷسعار'],
      rows: [['مصرف', 'نقدي', 'الشركة', 'المادة', 'رقم الصنف']],
      usedOcr: false,
      hasHeaderImage: true,
    },
  ]);
  assert.equal(meta.rawSupplierName, null);
  assert.equal(meta.rejectedTitleCandidate, 'قائمة الأسعار');
  assert.equal(meta.headerImageDetected, true);
  assert.equal(meta.firstPageMetadataIncomplete, true);
  assert.equal(meta.issuedAt?.toISOString().slice(0, 10), '2026-04-16');
  assert.ok(meta.supplierWarning?.includes('قائمة الأسعار'));
});
