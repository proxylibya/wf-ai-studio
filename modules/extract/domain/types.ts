import type { CatalogFileTypeDto } from '../../../shared/contracts/index';

export type OcrRunner = (input: {
  pageNumber: number;
  pdfBytes: Uint8Array;
  imageBytesList: Uint8Array[];
}) => Promise<string>;

export type LegacyOfficeConverter = (input: {
  extension: '.xls' | '.doc';
  bytes: Uint8Array;
}) => Promise<Uint8Array>;

export interface ExtractFileInput {
  fileType: CatalogFileTypeDto;
  filename: string;
  bytes: Uint8Array;
  ocrRunner?: OcrRunner;
  legacyConverter?: LegacyOfficeConverter;
}

export interface RawExtractedPage {
  pageNumber: number;
  lines: string[];
  rows: string[][];
  usedOcr: boolean;
}

export interface ExtractedCatalogData {
  pages: RawExtractedPage[];
}

export interface FirstPageMetadata {
  rawSupplierName: string | null;
  issuedAt: Date | null;
  firstPageMetadataIncomplete: boolean;
}

export interface RawPriceCandidate {
  label: string | null;
  rawValue: string;
}

export interface NormalizedColumnRow {
  pageNumber: number;
  rowNumber: number;
  itemNumber: string;
  itemName: string;
  carModel: string;
  originalNumber: string;
  type: string;
  priceCandidates: RawPriceCandidate[];
}

export interface TextQualityAssessment {
  isAcceptable: boolean;
  totalChars: number;
  validChars: number;
  garbageRatio: number;
  validRatio: number;
}
