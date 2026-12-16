import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { RateLimitRepository } from '../../modules/auth/index';
import {
  addBookmark,
  BookmarkRepository,
  removeBookmark,
} from '../../modules/bookmarks/index';
import { ContactRepository, submitContactMessage } from '../../modules/support/index';

void test('bookmarks enforce CART_MAX=99, allow idempotent add, and free slot on remove', async () => {
  const repo = new BookmarkRepository();
  const userId = `u-${crypto.randomUUID()}`;
  const ids = Array.from({ length: 100 }, () => crypto.randomUUID());

  for (let i = 0; i < 99; i += 1) {
    const partId = ids[i];
    assert.ok(partId);
    const res = await addBookmark(userId, partId, repo);
    assert.equal(res.ok, true);
  }

  const existingId = ids[0];
  assert.ok(existingId);
  const idempotent = await addBookmark(userId, existingId, repo);
  assert.equal(idempotent.ok, true);
  if (idempotent.ok) assert.equal(idempotent.data.count, 99);

  const overflowId = ids[99];
  assert.ok(overflowId);
  const full = await addBookmark(userId, overflowId, repo);
  assert.equal(full.ok, false);
  if (!full.ok) {
    assert.equal(full.error.code, 'CART_FULL');
    assert.equal(full.error.message, 'سلة المشتريات ممتلئة');
  }

  const removed = await removeBookmark(userId, existingId, repo);
  assert.equal(removed.count, 98);
  const afterRemove = await addBookmark(userId, overflowId, repo);
  assert.equal(afterRemove.ok, true);
});

void test('contact submission enforces +218 phone, honeypot, min fill time, and 5 per 10 min limit', async () => {
  const repo = new ContactRepository();
  const rateLimiter = new RateLimitRepository(10 * 60 * 1000, 5);
  const now = 1_765_000_000_000;
  const started = now - 5000;

  const badPhone = await submitContactMessage(
    { name: 'أحمد', phone: '0501234567', body: 'رسالة اختبار صالحة', formStartedAt: started },
    '10.0.0.1',
    { repo, rateLimiter, nowMs: now },
  );
  assert.equal(badPhone.ok, false);
  if (!badPhone.ok) assert.equal(badPhone.error.code, 'VALIDATION_ERROR');

  const botHit = await submitContactMessage(
    { name: 'بوت', phone: '+218911234567', body: 'رسالة اختبار صالحة', website: 'spam.ly', formStartedAt: started },
    '10.0.0.1',
    { repo, rateLimiter, nowMs: now },
  );
  assert.equal(botHit.ok, false);

  const tooFast = await submitContactMessage(
    { name: 'سريع', phone: '+218911234567', body: 'رسالة اختبار صالحة', formStartedAt: now - 500 },
    '10.0.0.1',
    { repo, rateLimiter, nowMs: now },
  );
  assert.equal(tooFast.ok, false);
  if (!tooFast.ok) assert.equal(tooFast.error.code, 'RATE_LIMITED');

  for (let i = 0; i < 5; i += 1) {
    const okRes = await submitContactMessage(
      { name: 'أحمد علي', phone: '+218 91 123 4567', body: 'استفسار حول كتالوج قطع الغيار', formStartedAt: started },
      '10.0.0.2',
      { repo, rateLimiter, nowMs: now },
    );
    assert.equal(okRes.ok, true);
  }

  const sixth = await submitContactMessage(
    { name: 'أحمد علي', phone: '+218911234567', body: 'استفسار سادس متتالي', formStartedAt: started },
    '10.0.0.2',
    { repo, rateLimiter, nowMs: now },
  );
  assert.equal(sixth.ok, false);
  if (!sixth.ok) assert.equal(sixth.error.code, 'RATE_LIMITED');
});
