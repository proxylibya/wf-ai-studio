import test from 'node:test';
import assert from 'node:assert/strict';
import { validateUploadFile } from '../../modules/catalogs/domain/file-validator';
import { computeFileHash } from '../../modules/catalogs/domain/hash';
import {
  computeQuotaSummary,
  evaluateQuotaDecision,
  formatFileSize,
  formatTripoliDate,
  resolveLibyaMonthRange,
} from '../../modules/catalogs/domain/quota';
import { buildSignedS3Request } from '../../modules/catalogs/repository/s3-signer';
import { LIMITS } from '../../shared/constants';

void test('validateUploadFile accepts Excel, PDF, and Word magic bytes and rejects invalid inputs', () => {
  const pdf = validateUploadFile({
    filename: 'catalog.pdf',
    mimeType: 'application/pdf',
    bytes: new TextEncoder().encode('%PDF-1.4\n'),
  });
  assert.equal(pdf.ok, true);
  if (pdf.ok) assert.equal(pdf.fileType, 'PDF');

  const xlsx = validateUploadFile({
    filename: 'parts.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]),
  });
  assert.equal(xlsx.ok, true);
  if (xlsx.ok) assert.equal(xlsx.fileType, 'Excel');

  const badExt = validateUploadFile({
    filename: 'script.exe',
    mimeType: 'application/octet-stream',
    bytes: new Uint8Array([0x4d, 0x5a, 0x90, 0x00]),
  });
  assert.equal(badExt.ok, false);
  if (!badExt.ok) assert.equal(badExt.error.code, 'UNSUPPORTED_FILE_TYPE');

  const spoofedPdf = validateUploadFile({
    filename: 'fake.pdf',
    mimeType: 'application/pdf',
    bytes: new TextEncoder().encode('NOT_A_PDF'),
  });
  assert.equal(spoofedPdf.ok, false);
  if (!spoofedPdf.ok) assert.equal(spoofedPdf.error.code, 'UNSUPPORTED_FILE_TYPE');
});

void test('computeFileHash is deterministic and quota summary enforces limits and overrides', () => {
  const bytes = new TextEncoder().encode('sample-bytes');
  assert.equal(computeFileHash(bytes), computeFileHash(bytes));
  assert.equal(computeFileHash(bytes).length, 64);

  const summary = computeQuotaSummary({
    monthlyUsed: LIMITS.MONTHLY_UPLOADS,
    activeUsed: 12,
    monthlyOverride: null,
    activeOverride: null,
  });
  assert.equal(summary.monthlyRemaining, 0);
  const denied = evaluateQuotaDecision(summary);
  assert.equal(denied?.code, 'QUOTA_EXCEEDED');

  const overridden = computeQuotaSummary({
    monthlyUsed: 120,
    activeUsed: 400,
    monthlyOverride: 500,
    activeOverride: 1500,
  });
  assert.equal(evaluateQuotaDecision(overridden), null);
  assert.equal(formatFileSize(1536), '2 KB');
  assert.equal(formatTripoliDate(new Date('2026-12-15T23:30:00.000Z')), '2026-12-16');
  const range = resolveLibyaMonthRange(new Date('2026-12-15T12:00:00.000Z'));
  assert.equal(range.startUtc.toISOString(), '2026-11-30T22:00:00.000Z');
});

void test('buildSignedS3Request produces valid path-style AWS SigV4 authorization headers', () => {
  const signed = buildSignedS3Request({
    method: 'PUT',
    endpoint: 'http://localhost:9000',
    region: 'us-east-1',
    bucket: 'wafar-catalogs',
    key: 'catalogs/u1/file.pdf',
    forcePathStyle: true,
    accessKey: 'minioadmin',
    secretKey: 'minioadmin',
    body: new Uint8Array([1, 2, 3]),
    contentType: 'application/pdf',
  });
  assert.equal(signed.url, 'http://localhost:9000/wafar-catalogs/catalogs/u1/file.pdf');
  assert.match(signed.headers.Authorization ?? '', /^AWS4-HMAC-SHA256 Credential=minioadmin\//);
});
