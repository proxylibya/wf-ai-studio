import { parseExcelCatalog } from '../parsers/excel-parser';
import { convertLegacyOfficeFile } from '../parsers/legacy-converter';
import { runHybridOcr } from '../parsers/ocr-runner';
import { parsePdfCatalog } from '../parsers/pdf-parser';
import { tryExtractViaPythonService } from '../parsers/python-client';
import { parseWordCatalog } from '../parsers/word-parser';
import type { ExtractedCatalogData, ExtractFileInput } from '../domain/types';

export async function extractParts(input: ExtractFileInput): Promise<ExtractedCatalogData> {
  const pythonResult = await tryExtractViaPythonService(input.filename, input.bytes);
  if (pythonResult && pythonResult.pages.some((p) => p.rows.length > 0)) {
    return { ...pythonResult, filename: input.filename };
  }
  const legacyConverter = input.legacyConverter ?? convertLegacyOfficeFile;
  const ocrRunner = input.ocrRunner ?? runHybridOcr;
  switch (input.fileType) {
    case 'Excel':
      return {
        ...(await parseExcelCatalog(input.filename, input.bytes, legacyConverter)),
        filename: input.filename,
        engineUsed: 'ts-v2-geometric',
      };
    case 'Word':
      return {
        ...(await parseWordCatalog(input.filename, input.bytes, legacyConverter)),
        filename: input.filename,
        engineUsed: 'ts-v2-geometric',
      };
    case 'PDF':
      return parsePdfCatalog(input.bytes, ocrRunner, {
        filename: input.filename,
        hasCustomOcrRunner: Boolean(input.ocrRunner),
        headerMetadataOcrRunner: input.headerMetadataOcrRunner,
        matchedSupplierName: input.matchedSupplierName,
        matchedSupplierSource: input.matchedSupplierSource,
        onOcrProgress: input.onOcrProgress,
        ocrDeadlineMs: input.ocrDeadlineMs,
      });
    default: {
      const exhaustive: never = input.fileType;
      throw new Error(`نوع ملف غير مدعوم للاستخراج: ${String(exhaustive)}`);
    }
  }
}
