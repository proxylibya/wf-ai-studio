import { parseExcelCatalog } from '../parsers/excel-parser';
import { convertLegacyOfficeFile } from '../parsers/legacy-converter';
import { runLocalTesseractOcr } from '../parsers/ocr-runner';
import { parsePdfCatalog } from '../parsers/pdf-parser';
import { parseWordCatalog } from '../parsers/word-parser';
import type { ExtractedCatalogData, ExtractFileInput } from '../domain/types';

export async function extractParts(input: ExtractFileInput): Promise<ExtractedCatalogData> {
  const legacyConverter = input.legacyConverter ?? convertLegacyOfficeFile;
  const ocrRunner = input.ocrRunner ?? runLocalTesseractOcr;
  switch (input.fileType) {
    case 'Excel':
      return parseExcelCatalog(input.filename, input.bytes, legacyConverter);
    case 'Word':
      return parseWordCatalog(input.filename, input.bytes, legacyConverter);
    case 'PDF':
      return parsePdfCatalog(input.bytes, ocrRunner);
    default: {
      const exhaustive: never = input.fileType;
      throw new Error(`نوع ملف غير مدعوم للاستخراج: ${String(exhaustive)}`);
    }
  }
}
