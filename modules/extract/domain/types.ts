import type { MetadataSource } from '../../../shared/constants';
import type { CatalogFileTypeDto } from '../../../shared/contracts/index';

export type OcrRunner = (input: {
  pageNumber: number;
  pdfBytes: Uint8Array;
  preSlicedPdfBytes?: Uint8Array | undefined;
  imageBytesList: Uint8Array[];
}) => Promise<string>;

export interface HeaderOcrMetadataResult {
  supplierName: string | null;
  issuedAt: string | null;
  confidence: number;
}

export type HeaderMetadataOcrRunner = (input: {
  croppedPdfBytes: Uint8Array;
  filename: string;
}) => Promise<HeaderOcrMetadataResult | null>;

export type LegacyOfficeConverter = (input: {
  extension: '.xls' | '.doc';
  bytes: Uint8Array;
}) => Promise<Uint8Array>;

export interface ExtractFileInput {
  fileType: CatalogFileTypeDto;
  filename: string;
  bytes: Uint8Array;
  ocrRunner?: OcrRunner;
  headerMetadataOcrRunner?: HeaderMetadataOcrRunner;
  legacyConverter?: LegacyOfficeConverter;
  matchedSupplierName?: string | null;
  matchedSupplierSource?: 'header-fingerprint' | 'phone-match' | null;
  onOcrProgress?: (done: number, total: number) => void;
  ocrDeadlineMs?: number;
}

export interface PdfDocumentMetadata {
  title: string | null;
  author: string | null;
  creationDate: Date | null;
  modDate: Date | null;
}

export interface RawExtractedPage {
  pageNumber: number;
  lines: string[];
  rawLines?: string[] | undefined;
  footerLines?: string[] | undefined;
  rows: string[][];
  usedOcr: boolean;
  hasHeaderImage?: boolean | undefined;
  headerGarbled?: boolean | undefined;
  headerFingerprint?: string | null | undefined;
  headerPhones?: string[] | undefined;
  rawRowTexts?: string[] | undefined;
  mergedCounts?: number[] | undefined;
  sourceRowNumbersList?: number[][] | undefined;
  sectionContexts?: (string | undefined)[] | undefined;
  validRatio?: number | undefined;
}

export interface ExtractedCatalogData {
  pages: RawExtractedPage[];
  engineUsed?: 'python-pdfplumber-paddleocr' | 'python-docling-paddleocr' | 'ts-v2-geometric' | undefined;
  filename?: string | undefined;
  pdfInfo?: PdfDocumentMetadata | null | undefined;
  headerSupplierOverride?: string | null | undefined;
  headerIssuedAtOverride?: string | null | undefined;
  headerMetadataConfidence?: number | undefined;
  headerFingerprint?: string | null | undefined;
  headerPhones?: string[] | undefined;
  headerGarbled?: boolean | undefined;
  hasHeaderImage?: boolean | undefined;
  matchedSupplierId?: string | null | undefined;
  matchedSupplierName?: string | null | undefined;
  matchedSupplierSource?: 'header-fingerprint' | 'phone-match' | null | undefined;
  ocrWarning?: string | null | undefined;
  ocrSkippedPages?: number | undefined;
}

export interface FirstPageMetadata {
  rawSupplierName: string | null;
  issuedAt: Date | null;
  firstPageMetadataIncomplete: boolean;
  supplierConfidence?: number | undefined;
  supplierSource?: MetadataSource | null | undefined;
  issuedAtConfidence?: number | undefined;
  issuedAtSource?: MetadataSource | null | undefined;
  supplierWarning?: string | null | undefined;
  headerImageDetected?: boolean | undefined;
  headerGarbled?: boolean | undefined;
  headerFingerprint?: string | null | undefined;
  headerPhones?: string[] | undefined;
  rejectedTitleCandidate?: string | null | undefined;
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
  sectionContext?: string | undefined;
  rawText?: string | undefined;
  mergedLineCount?: number | undefined;
  sourceRowNumbers?: number[] | undefined;
}

export interface TextQualityAssessment {
  isAcceptable: boolean;
  totalChars: number;
  validChars: number;
  garbageRatio: number;
  validRatio: number;
  garbledNonAsciiRatio: number;
}
