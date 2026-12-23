export { normalizeColumns } from './domain/column-normalizer';
export { deduplicateRows } from './domain/deduplicate';
export { disentangleForPersistence, disentangleNormalizedRow } from './domain/deep-disentangler';
export { extractFirstPageMetadata, type ExtractMetadataOptions } from './domain/first-page-metadata';
export { extractLibyanCarAndNotes, extractTechnicalNotes } from './domain/libyan-car-catalog';
export { extractLibyanPhonesFromText } from './domain/metadata-layers';
export { extractOemFromText, isDimensionSpec, isValidExplicitOem } from './domain/oem-extractor';
export { decodePrintPdfText, hasGarbledPrintPdfEncoding } from './domain/pdf-font-decoder';
export { extractGeometricTablePage, groupTokensIntoBands } from './domain/pdf-table-geometry';
export {
  hasArabicText,
  isLikelyRtlRow,
  joinCellTokensRtl,
  joinWrappedCellLines,
  sortLinesInBand,
} from './domain/rtl-bidi';
export {
  assessPageTextQuality,
  hasControlOrPuaChars,
  hasGarbledHeaderLines,
  normalizeArabicSearchKey,
  normalizeArabicUnicode,
  normalizeDigitsAndSpaces,
} from './domain/text-quality';
export type {
  ExtractFileInput,
  ExtractedCatalogData,
  FirstPageMetadata,
  HeaderMetadataOcrRunner,
  HeaderOcrMetadataResult,
  LegacyOfficeConverter,
  NormalizedColumnRow,
  OcrRunner,
  PdfDocumentMetadata,
  RawExtractedPage,
  RawPriceCandidate,
  TextQualityAssessment,
} from './domain/types';
export { extractHeaderMetadataWithFallback } from './parsers/ocr-runner';
export { cropPdfHeaderFooterPdf, extractPdfDocMetadata, extractPdfPageSlice } from './parsers/pdf-cropper';
export {
  inspectPdfHeaderSignals,
  inspectPdfPageHeaderZone,
  type StageOneInspectionResult,
} from './parsers/pdf-header-signals';
export { isPythonExtractorConfigured, tryExtractViaPythonService } from './parsers/python-client';
export { extractParts } from './service/extract-service';
export {
  getLabRunById,
  overrideLabRunSupplier,
  runExtractionLabAnalysis,
} from './service/extraction-lab-service';

export const EXTRACT_MODULE_READY = true;
