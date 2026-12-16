import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPriceDisplay,
  sanitizeSearchQueryForViewer,
  toGuestPartRow,
  toMerchantPartRow,
  type PartSearchRawRow,
} from '../../modules/parts/domain/price-dto';
import { matchesArabicTokensInMemory } from '../../modules/search/domain/arabic-query';
import type { PartSearchQuery } from '../../shared/contracts/index';

const SAMPLE_ROW: PartSearchRawRow = {
  id: '11111111-1111-4111-8111-111111111111',
  catalogId: '22222222-2222-4222-8222-222222222222',
  supplierId: '33333333-3333-4333-8333-333333333333',
  itemNumber: 'NS-4410',
  itemName: 'طرمبات بنزين نيسان',
  carModel: 'نيسان صني',
  originalNumber: '565002W300',
  type: 'كوري',
  pricePrimary: '420.000',
  priceSecondaryAmount: '450.000',
  priceSecondaryLabel: 'قطعة',
  supplierName: 'المدار',
  family: 'engine',
  createdAt: new Date('2026-12-15T10:00:00.000Z'),
};

void test('formatPriceDisplay formats 3 decimals without thousands separator', () => {
  assert.equal(formatPriceDisplay('10'), '10.000');
  assert.equal(formatPriceDisplay('1250000.5'), '1250000.500');
  assert.equal(formatPriceDisplay(null), 'بدون سعر');
});

void test('toGuestPartRow strips all price fields while toMerchantPartRow preserves them', () => {
  const guest = toGuestPartRow(SAMPLE_ROW);
  assert.equal('pricePrimary' in guest, false);
  assert.equal('priceSecondaryAmount' in guest, false);
  assert.equal('priceSecondaryLabel' in guest, false);

  const merchant = toMerchantPartRow(SAMPLE_ROW);
  assert.equal(merchant.pricePrimary, '420.000');
  assert.equal(merchant.priceSecondaryAmount, '450.000');
  assert.equal(merchant.priceSecondaryLabel, 'قطعة');
});

void test('sanitizeSearchQueryForViewer removes price filters and price sort for guest', () => {
  const raw: PartSearchQuery = {
    q: 'فلتر',
    supplier: [],
    minPrice: '10',
    maxPrice: '500',
    sort: 'pricePrimary',
    dir: 'asc',
    page: 1,
    pageSize: 20,
  };
  const sanitizedGuest = sanitizeSearchQueryForViewer(raw, 'guest');
  assert.equal(sanitizedGuest.minPrice, undefined);
  assert.equal(sanitizedGuest.maxPrice, undefined);
  assert.equal(sanitizedGuest.sort, 'createdAt');

  const sanitizedMerchant = sanitizeSearchQueryForViewer(raw, 'merchant');
  assert.equal(sanitizedMerchant.minPrice, '10');
  assert.equal(sanitizedMerchant.sort, 'pricePrimary');
});

void test('matchesArabicTokensInMemory supports Arabic stems and partial part numbers', () => {
  const text = `${SAMPLE_ROW.itemNumber} ${SAMPLE_ROW.itemName} ${SAMPLE_ROW.originalNumber}`;
  assert.equal(matchesArabicTokensInMemory(text, 'طرمبة'), true);
  assert.equal(matchesArabicTokensInMemory(text, '565002'), true);
  assert.equal(matchesArabicTokensInMemory(text, 'بطارية'), false);
  assert.equal(matchesArabicTokensInMemory('بطاريات 70 امبير', 'بطارية'), true);
  assert.equal(matchesArabicTokensInMemory('بطارية 70 امبير', 'بطاريات'), true);
});
