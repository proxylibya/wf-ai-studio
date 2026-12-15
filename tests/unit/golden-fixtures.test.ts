import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const GOLDEN_DIR = path.join(process.cwd(), 'tests', 'fixtures', 'golden');

describe('golden test fixtures (D-080)', () => {
  it('provides valid binary XLSX and DOCX OOXML archives', () => {
    for (const filename of ['catalog-sample.xlsx', 'catalog-sample.docx']) {
      const buf = fs.readFileSync(path.join(GOLDEN_DIR, filename));
      expect(buf.length).toBeGreaterThan(200);
      expect(buf.subarray(0, 2).toString('ascii')).toBe('PK');
    }
  });

  it('provides both text-layer PDF and image-only scanned PDF for OCR', () => {
    const textPdf = fs.readFileSync(path.join(GOLDEN_DIR, 'catalog-sample.pdf'), 'latin1');
    expect(textPdf.startsWith('%PDF-1.4')).toBe(true);
    expect(textPdf).toContain('BT');
    expect(textPdf).toContain('565002W300');

    const scannedPdf = fs.readFileSync(path.join(GOLDEN_DIR, 'catalog-scanned.pdf'), 'latin1');
    expect(scannedPdf.startsWith('%PDF-1.4')).toBe(true);
    expect(scannedPdf).toContain('/Subtype /Image');
    expect(scannedPdf).not.toContain('BT');
  });
});
