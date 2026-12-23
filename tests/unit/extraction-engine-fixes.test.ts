import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  decodePrintPdfText,
  disentangleForPersistence,
  extractFirstPageMetadata,
  extractLibyanCarAndNotes,
  extractParts,
  isValidExplicitOem,
  joinCellTokensRtl,
  normalizeColumns,
} from '../../modules/extract/index';
import { runOcrForPendingPages } from '../../modules/extract/parsers/pdf-ocr-batch';
import { splitCarModelFromName } from '../../modules/parts/domain/car-model';
import { assignFamily } from '../../modules/parts/domain/family';
import { matchesArabicTokensInMemory } from '../../modules/search/domain/arabic-query';
import { fixArabicOrthography } from '../../shared/arabic-orthography';
import { PART_FAMILIES } from '../../shared/constants';

const SAMPLES_DIR = path.join(process.cwd(), 'public', 'assets', 'aistudio');

function loadSample(filename: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(SAMPLES_DIR, filename)));
}

describe('Phase A — Microsoft Print To PDF deterministic font decoder', () => {
  it('decodes bold header phrases and PUA Arabic company title', () => {
    expect(decodePrintPdfText('سعʙ الॻʮع')).toBe('سعر البيع');
    expect(decodePrintPdfText('الʙقʤ اﻻصلي')).toBe('الرقم الاصلي');
    expect(decodePrintPdfText('الʵـــ ʙؕة')).toBe('الشركة');
    expect(decodePrintPdfText('اســـــــʤ الʹʶف')).toBe('اسم الصنف');
    expect(decodePrintPdfText('رقʤ الʹʶف')).toBe('رقم الصنف');
    expect(decodePrintPdfText('')).toBe('شركة الجدار الجديد');
  });

  it('decodes body words with garbled runs and hyphenated tokens', () => {
    expect(decodePrintPdfText('اتʨʰʷلة اسʖʢ تʨسان')).toBe('اتشبولة اسطب توسان');
    expect(decodePrintPdfText('اسȞاتلة ازʛȄ')).toBe('اسكاتلة ازيرا');
    expect(decodePrintPdfText('تغلʅॽ-مʝȃʨ')).toBe('تغليف-موبس');
    expect(decodePrintPdfText('ʝʶʻʽج ʨʽʰʺؗ')).toBe('جينسس كمبيو');
    expect(decodePrintPdfText('مʺॽʁʱʶة')).toBe('مستقيمة');
    expect(decodePrintPdfText('هॽɾاʱʻس')).toBe('سنتافيه');
    expect(decodePrintPdfText('ʗʻʶاك')).toBe('اكسنت');
  });
});

describe('Phase B — Partial OCR save when OCR fails or is unavailable', () => {
  it('returns partial warning when text pages already succeeded and OCR runner fails', async () => {
    const res = await runOcrForPendingPages(
      [{ pageNumber: 2, hasHeaderImage: false, footerLines: [] }],
      new Uint8Array([1, 2, 3]),
      async () => {
        throw new Error('تم استنفاد حصة الرؤية السحابية (429)');
      },
      { hasCustomRunner: true, acceptedTextPagesCount: 3, deadlineMs: 5000 },
    );
    expect(res.skippedCount).toBe(1);
    expect(res.warning).toContain('جزئياً');
  });
});

describe('Phase C — Arabic orthography, BiDi OEM, and OEM validation', () => {
  it('fixes swapped lam-alif, hamza order, and common Libyan catalog typos', () => {
    expect(fixArabicOrthography('المسار الجديد األول')).toBe('المسار الجديد الأول');
    expect(fixArabicOrthography('عضالت امامي')).toBe('عضلات امامي');
    expect(fixArabicOrthography('الستيراد قطع غيار')).toBe('لاستيراد قطع غيار');
    expect(fixArabicOrthography('اماىم يمين')).toBe('أمامي يمين');
  });

  it('restores visually reversed Hyundai/Kia hyphenated and dotted OEM tokens', () => {
    expect(
      joinCellTokensRtl([
        { str: '4Y100', x: 310, y: 606, width: 41 },
        { str: '-93860', x: 351, y: 606, width: 44 },
      ]),
    ).toBe('93860-4Y100');
    expect(
      joinCellTokensRtl([
        { str: 'F2000', x: 300, y: 500, width: 40 },
        { str: '.56540', x: 340, y: 500, width: 40 },
      ]),
    ).toBe('56540.F2000');
  });

  it('accepts dotted OEMs and explicit 4-digit codes while rejecting Arabic and dimensions', () => {
    expect(isValidExplicitOem('56540.3X000')).toBe(true);
    expect(isValidExplicitOem('1220', { allowFourDigit: true })).toBe(true);
    expect(isValidExplicitOem('2012', { allowFourDigit: true })).toBe(false);
    expect(isValidExplicitOem('بالسرية 4 قطع')).toBe(false);
    expect(isValidExplicitOem('225*125*51')).toBe(false);
    expect(isValidExplicitOem('22*25*52.5')).toBe(false);
    expect(isValidExplicitOem('AL875*13')).toBe(false);
    expect(isValidExplicitOem('UP')).toBe(false);
  });
});

describe('Phase D — Unified base car model, sorted years, and 6-family enrichment', () => {
  it('keeps sorted years in itemName and emits clean base carModel for search filters', () => {
    const split = splitCarModelFromName('باطني امامي كامري (2007-2003)');
    expect(split.carModel).toBe('كامري');
    expect(split.itemName).toContain('2003-2007');
    expect(extractLibyanCarAndNotes('عضالت 2007-2003').baseCarModel).toBe('كامري');
  });

  it('preserves strictly six canonical families and classifies Libyan parts accurately', () => {
    expect(PART_FAMILIES).toHaveLength(6);
    expect(assignFamily('اسكاتلة توسان كهربائية')).toBe('suspension');
    expect(assignFamily('باطني امامي ازيرا')).toBe('brakes');
    expect(assignFamily('غطاء رادياتورى')).toBe('cooling');
    expect(assignFamily('اتشبولة حرارة')).toBe('cooling');
    expect(assignFamily('خيوط شماعي')).toBe('batteries');
    expect(assignFamily('فلتر هواء')).toBe('filters');
    expect(assignFamily('بسطوني النترا')).toBe('engine');
  });

  it('matches Libyan orthography synonyms in search', () => {
    expect(matchesArabicTokensInMemory('عضالت امامي 2006', 'عضلات')).toBe(true);
    expect(matchesArabicTokensInMemory('غطاء رادياتورى سوناتا', 'راديتر')).toBe(true);
    expect(matchesArabicTokensInMemory('4Y100-93860', '93860-4Y100')).toBe(true);
  });
});

describe('Phase E — Golden real PDF regression checks (no OCR)', () => {
  it('extracts Al-Barari PDF cleanly without OCR and surfaces header phones', async () => {
    const ext = await extractParts({
      fileType: 'PDF',
      filename: 'barari.pdf',
      bytes: loadSample('_______________________647d9bf7_b13b_45fd_9a79_af81db36c448_88721bc2.pdf'),
    });
    const rows = disentangleForPersistence(normalizeColumns(ext.pages));
    const meta = extractFirstPageMetadata(ext.pages, ext);
    expect(rows.length).toBeGreaterThan(1000);
    expect(meta.headerPhones).toContain('+218914340505');
    expect(rows.some((r) => r.itemName.includes('اسكاتلة'))).toBe(true);
    expect(rows.some((r) => r.originalNumber === '56500-D3000')).toBe(true);
  });

  it('extracts Al-Jidar Al-Jadeed supplier name from PUA header font', async () => {
    const ext = await extractParts({
      fileType: 'PDF',
      filename: 'jidar.pdf',
      bytes: loadSample('_____________________________2026_1_27_ca1f7093.pdf'),
    });
    const meta = extractFirstPageMetadata(ext.pages, ext);
    expect(meta.rawSupplierName).toBe('شركة الجدار الجديد');
  });

  it('eliminates leaked footer rows in 02 & 03, fixes BiDi OEM in 05, rescues 06, and matches 04 search', async () => {
    const ext02 = await extractParts({ fileType: 'PDF', filename: '02_554ddc20.pdf', bytes: loadSample('02_554ddc20.pdf') });
    const rows02 = disentangleForPersistence(normalizeColumns(ext02.pages));
    expect(rows02.filter((r) => r.itemName.includes('bourj.alkhair15@gmail.com'))).toHaveLength(0);
    expect(rows02.some((r) => r.originalNumber === '56540.0U500')).toBe(true);

    const ext03 = await extractParts({ fileType: 'PDF', filename: '03_bc6b282e.pdf', bytes: loadSample('03_bc6b282e.pdf') });
    const rows03 = disentangleForPersistence(normalizeColumns(ext03.pages));
    expect(rows03.filter((r) => r.itemNumber.includes('0910034077'))).toHaveLength(0);

    const ext04 = await extractParts({ fileType: 'PDF', filename: '04_b744fee8.pdf', bytes: loadSample('04_b744fee8.pdf') });
    const rows04 = disentangleForPersistence(normalizeColumns(ext04.pages));
    expect(rows04.some((r) => matchesArabicTokensInMemory(r.itemName, 'عضلات'))).toBe(true);
    expect(rows04.some((r) => matchesArabicTokensInMemory(r.itemName, 'راديتر'))).toBe(true);

    const ext05 = await extractParts({ fileType: 'PDF', filename: '05_1285e62f.pdf', bytes: loadSample('05_1285e62f.pdf') });
    const rows05 = disentangleForPersistence(normalizeColumns(ext05.pages));
    expect(rows05.some((r) => r.originalNumber === '93860-4Y100')).toBe(true);
    expect(rows05.some((r) => r.originalNumber === '4Y100-93860')).toBe(false);

    const ext06 = await extractParts({ fileType: 'PDF', filename: '06_a215f8e4.pdf', bytes: loadSample('06_a215f8e4.pdf') });
    const rows06 = disentangleForPersistence(normalizeColumns(ext06.pages));
    expect(rows06.length).toBeGreaterThan(500);
    expect(rows06.filter((r) => /[\u0600-\u06ff]/.test(r.originalNumber))).toHaveLength(0);
  }, 60_000);

  it('rejects 4d6a68c5 dimension OEMs cleanly', async () => {
    const ext = await extractParts({
      fileType: 'PDF',
      filename: '4d6a68c5.pdf',
      bytes: loadSample('________________________________4d6a68c5.pdf'),
    });
    const rows = disentangleForPersistence(normalizeColumns(ext.pages));
    expect(rows.filter((r) => /\d+\*\d+/.test(r.originalNumber))).toHaveLength(0);
  }, 30_000);
});
