import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  disentangleNormalizedRow,
  extractParts,
  joinWrappedCellLines,
  normalizeColumns,
} from '../../modules/extract/index';
import { assignFamily } from '../../modules/parts/index';

const ASSETS_DIR = path.join(process.cwd(), 'public', 'assets', 'aistudio');

async function extractDisentangled(filename: string) {
  const bytes = new Uint8Array(fs.readFileSync(path.join(ASSETS_DIR, filename)));
  const extracted = await extractParts({
    fileType: 'PDF',
    filename,
    bytes,
    ocrRunner: async () => '',
    headerMetadataOcrRunner: async () => null,
  });
  return normalizeColumns(extracted.pages).map((row, idx) => disentangleNormalizedRow(row, idx));
}

describe('P1 generic table unification across templates B, C & family classifier', () => {
  it('stitches wrapped cell fragments without extra spaces', () => {
    expect(joinWrappedCellLines(['BTX/CHINA/ج', 'ودة'])).toBe('BTX/CHINA/جودة');
    expect(joinWrappedCellLines(['MAGNATIC10-', 'W40'])).toBe('MAGNATIC10-W40');
    expect(joinWrappedCellLines(['21443-2B10/02', '0'])).toBe('21443-2B10/020');
    expect(joinWrappedCellLines(['SAMSUN', 'G'])).toBe('SAMSUNG');
  });

  it('recovers Template B garbled-header wide-column table (a215f8e4.pdf) with zero leaked headers', async () => {
    const rows = await extractDisentangled('06_a215f8e4.pdf');
    expect(rows.length).toBeGreaterThanOrEqual(1550);
    expect(rows.filter((r) => !r.itemNumber).length).toBe(0);
    expect(rows.filter((r) => r.originalNumber.length > 0).length).toBeGreaterThanOrEqual(1220);
    expect(rows.some((r) => r.originalNumber === 'اللون ابيض' || r.originalNumber === '12V21/5W')).toBe(false);
    expect(rows.some((r) => r.originalNumber === '3X000')).toBe(true);
    expect(rows.some((r) => r.itemName.includes('قوائم أسعار'))).toBe(false);
  }, 30_000);

  it('splits Template B type column out of البيان and preserves OEMs (4d6a68c5.pdf)', async () => {
    const rows = await extractDisentangled('________________________________4d6a68c5.pdf');
    expect(rows.length).toBeGreaterThanOrEqual(2700);
    expect(rows.filter((r) => r.originalNumber.length > 0).length).toBeGreaterThanOrEqual(1950);
    expect(rows.some((r) => r.originalNumber === 'STD' || r.originalNumber === '0.50' || r.originalNumber === '22*25*50')).toBe(false);
    expect(rows.some((r) => r.originalNumber === '2X600')).toBe(true);
    expect(rows.filter((r) => r.type.length > 0).length).toBeGreaterThanOrEqual(2500);
    const first = rows[0];
    expect(first?.itemNumber).toBe('6059');
    expect(first?.originalNumber).toBe('SP2012');
    expect(first?.type).toBe('HIQ');
  }, 30_000);

  it('maps Template C aliases, splits adjacent price/company headers, and strips quotes (06d83544.pdf)', async () => {
    const rows = await extractDisentangled('___________Z-PRO_25-6-2026_06d83544.pdf');
    expect(rows.length).toBeGreaterThanOrEqual(390);
    expect(rows.filter((r) => !r.itemNumber).length).toBe(0);
    expect(rows.filter((r) => r.originalNumber.length > 0).length).toBe(rows.length);
    expect(rows.filter((r) => r.type === 'Z-PRO').length).toBe(rows.length);
    expect(rows[0]?.originalNumber).toBe('56500-B9500');
    expect(rows[0]?.carModel).toContain('i10');
  }, 30_000);

  it('merges 2-line رقم/الصنف headers and extracts embedded 4-col OEMs without false years or engine codes (0b95916c.pdf)', async () => {
    const rows = await extractDisentangled('___________________________________0b95916c.pdf');
    expect(rows.length).toBeGreaterThanOrEqual(210);
    expect(rows.filter((r) => !r.itemNumber).length).toBe(0);
    expect(rows.filter((r) => r.originalNumber.length > 0).length).toBeGreaterThanOrEqual(95);
    expect(rows.filter((r) => /^(?:4G\d{2}[A-Z]?|G4[A-Z]{2}|D4[A-Z]{2}|4B1[0-2]|4A202|L200)$/i.test(r.originalNumber)).length).toBe(0);
    expect(rows[0]?.itemNumber).toBe('6544');
    expect(rows[0]?.originalNumber).toBe('D-1173');
    expect(rows[2]?.originalNumber).toBe('');
  }, 30_000);

  it('reduces engine over-classification on 05_1285e62f.pdf using Libyan auto-parts rules', async () => {
    const rows = await extractDisentangled('05_1285e62f.pdf');
    const counts = { engine: 0, suspension: 0, cooling: 0, brakes: 0, filters: 0, batteries: 0 };
    for (const r of rows) {
      counts[assignFamily(r.itemName, r.type)] += 1;
    }
    expect(counts.engine / rows.length).toBeLessThan(0.55);
    expect(counts.suspension).toBeGreaterThan(800);
    expect(counts.cooling).toBeGreaterThan(300);
    expect(counts.brakes).toBeGreaterThan(150);
    expect(counts.batteries).toBeGreaterThan(100);
  }, 60_000);
});
