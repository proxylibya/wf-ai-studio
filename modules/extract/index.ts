export { normalizeColumns } from './domain/column-normalizer';
export { deduplicateRows } from './domain/deduplicate';
export { extractFirstPageMetadata } from './domain/first-page-metadata';
export { assessPageTextQuality, normalizeDigitsAndSpaces } from './domain/text-quality';
export type {
  ExtractFileInput,
  ExtractedCatalogData,
  FirstPageMetadata,
  LegacyOfficeConverter,
  NormalizedColumnRow,
  OcrRunner,
  RawExtractedPage,
  RawPriceCandidate,
  TextQualityAssessment,
} from './domain/types';
export { extractParts } from './service/extract-service';

export const EXTRACT_MODULE_READY = true;
