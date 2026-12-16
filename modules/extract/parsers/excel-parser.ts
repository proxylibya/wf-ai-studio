import path from 'node:path';
import { Readable } from 'node:stream';
import ExcelJS from 'exceljs';
import { EXTRACTION_LIMITS } from '../../../shared/constants';
import { normalizeDigitsAndSpaces } from '../domain/text-quality';
import type { ExtractedCatalogData, LegacyOfficeConverter, RawExtractedPage } from '../domain/types';

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return normalizeDigitsAndSpaces(val);
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return normalizeDigitsAndSpaces(val.richText.map((r) => r.text).join(''));
    }
    if ('result' in val && val.result !== undefined) {
      return cellValueToString(val.result);
    }
    if ('text' in val && typeof val.text === 'string') {
      return normalizeDigitsAndSpaces(val.text);
    }
  }
  return '';
}

function readWorksheetRows(worksheet: ExcelJS.Worksheet, currentTotalRows: number): string[][] {
  const rows: string[][] = [];
  const colCount = Math.min(worksheet.columnCount || 12, 30);
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    if (currentTotalRows + rows.length >= EXTRACTION_LIMITS.MAX_ROWS) {
      throw new Error(`تجاوز الملف الحد الأقصى المسموح للصفوف (${EXTRACTION_LIMITS.MAX_ROWS})`);
    }
    const cells: string[] = [];
    for (let c = 1; c <= colCount; c += 1) {
      const cell = row.getCell(c);
      const effective = cell.isMerged && cell.master ? cell.master.value : cell.value;
      cells.push(cellValueToString(effective));
    }
    while (cells.length > 0 && (cells[cells.length - 1] ?? '') === '') {
      cells.pop();
    }
    if (cells.some((v) => v.length > 0)) rows.push(cells);
  });
  return rows;
}

export async function parseExcelCatalog(
  filename: string,
  bytes: Uint8Array,
  legacyConverter?: LegacyOfficeConverter,
): Promise<ExtractedCatalogData> {
  const ext = path.extname(filename).toLowerCase();
  let xlsxBytes = bytes;
  if (ext === '.xls') {
    if (!legacyConverter) {
      throw new Error('تعذر تحويل ملف .xls القديم بدون محول المكتب المحلي');
    }
    xlsxBytes = await legacyConverter({ extension: '.xls', bytes });
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.read(Readable.from([xlsxBytes]));
  if (workbook.worksheets.length > EXTRACTION_LIMITS.MAX_PAGES) {
    throw new Error(`تجاوز الملف الحد الأقصى للأوراق (${EXTRACTION_LIMITS.MAX_PAGES})`);
  }
  const pages: RawExtractedPage[] = [];
  let totalRows = 0;
  workbook.worksheets.forEach((sheet, idx) => {
    const rows = readWorksheetRows(sheet, totalRows);
    totalRows += rows.length;
    const lines = rows.slice(0, 10).map((r) => r.filter(Boolean).join(' ')).filter(Boolean);
    pages.push({ pageNumber: idx + 1, lines, rows, usedOcr: false });
  });
  return { pages };
}
