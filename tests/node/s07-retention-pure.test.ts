import assert from 'node:assert/strict';
import test from 'node:test';
import { computeRetentionCutoff, isCatalogExpired } from '../../modules/catalogs/domain/retention';

void test('computeRetentionCutoff subtracts exact 90 days by default', () => {
  const now = new Date('2026-12-17T12:00:00.000Z');
  const cutoff = computeRetentionCutoff(now);
  assert.equal(cutoff.toISOString(), '2026-09-18T12:00:00.000Z');
});

void test('isCatalogExpired matches strict > 90 days rule and excludes manual/deleted catalogs', () => {
  const now = new Date('2026-12-17T12:00:00.000Z');
  const cutoff = computeRetentionCutoff(now);
  const exactly90Days = new Date(cutoff.getTime());
  const over90Days = new Date(cutoff.getTime() - 1000);
  const under90Days = new Date(cutoff.getTime() + 24 * 60 * 60 * 1000);

  assert.equal(isCatalogExpired(under90Days, cutoff, 'hash-1', null), false);
  assert.equal(isCatalogExpired(exactly90Days, cutoff, 'hash-2', null), false);
  assert.equal(isCatalogExpired(over90Days, cutoff, 'hash-3', null), true);
  assert.equal(isCatalogExpired(over90Days, cutoff, 'manual-admin-catalog', null), false);
  assert.equal(isCatalogExpired(over90Days, cutoff, 'hash-4', now), false);
});
