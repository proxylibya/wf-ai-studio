import { z } from 'zod';
import { METADATA_SOURCES } from '../constants';

export const MetadataSourceSchema = z.enum(METADATA_SOURCES);

export const ExtractionEngineKindSchema = z.enum([
  'python-pdfplumber-paddleocr',
  'python-docling-paddleocr',
  'ts-v2-geometric',
]);
export type ExtractionEngineKind = z.infer<typeof ExtractionEngineKindSchema>;

export const ExtractionFlagCodeSchema = z.enum([
  'MERGED_MULTILINE',
  'OEM_EXTRACTED_FROM_NAME',
  'MODEL_EXTRACTED_FROM_NAME',
  'TECHNICAL_NOTES_EXTRACTED',
  'MISSING_ITEM_NUMBER',
  'MISSING_OEM',
  'INVALID_OEM_SPEC',
  'MISSING_CAR_MODEL',
  'MISSING_PRICE',
  'SUSPICIOUS_ZERO_OR_DUMMY_PRICE',
  'PRICE_RATIO_ANOMALY',
  'FOREIGN_CURRENCY',
  'SUPPLIER_HEADER_IMAGE_ONLY',
  'SUPPLIER_HEADER_PUA_GARBLED',
  'SUPPLIER_TITLE_REJECTED',
  'LOW_CONFIDENCE',
]);
export type ExtractionFlagCode = z.infer<typeof ExtractionFlagCodeSchema>;

export const LabRowDtoSchema = z.object({
  id: z.string(),
  pageNumber: z.number().int().positive(),
  rowNumber: z.number().int().positive(),
  sourceRowNumbers: z.array(z.number().int().positive()),
  mergedLineCount: z.number().int().positive(),
  rawText: z.string(),
  itemNumber: z.string(),
  itemName: z.string(),
  carModel: z.string(),
  originalNumber: z.string(),
  type: z.string(),
  technicalNotes: z.string(),
  pricePrimary: z.string().nullable(),
  priceSecondaryAmount: z.string().nullable(),
  priceSecondaryLabel: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  flags: z.array(ExtractionFlagCodeSchema),
});
export type LabRowDto = z.infer<typeof LabRowDtoSchema>;

export const PageHealthDtoSchema = z.object({
  pageNumber: z.number().int().positive(),
  rawLineCount: z.number().int().nonnegative(),
  rowCount: z.number().int().nonnegative(),
  mergedRows: z.number().int().nonnegative(),
  anomalyCount: z.number().int().nonnegative(),
  usedOcr: z.boolean(),
  validRatio: z.number().min(0).max(1),
  hasHeaderImage: z.boolean(),
});
export type PageHealthDto = z.infer<typeof PageHealthDtoSchema>;

export const ExtractionMetadataDtoSchema = z.object({
  rawSupplierName: z.string().nullable(),
  normalizedSupplierName: z.string().nullable(),
  issuedAt: z.string().nullable(),
  firstPageMetadataIncomplete: z.boolean(),
  supplierConfidence: z.number().min(0).max(1),
  supplierSource: MetadataSourceSchema.nullable().optional(),
  issuedAtConfidence: z.number().min(0).max(1).optional(),
  issuedAtSource: MetadataSourceSchema.nullable().optional(),
  supplierWarning: z.string().nullable(),
  headerImageDetected: z.boolean(),
  headerFingerprint: z.string().nullable().optional(),
  headerPhones: z.array(z.string()).optional(),
});
export type ExtractionMetadataDto = z.infer<typeof ExtractionMetadataDtoSchema>;

export const ExtractionMetricsDtoSchema = z.object({
  totalPages: z.number().int().nonnegative(),
  totalRows: z.number().int().nonnegative(),
  cleanRows: z.number().int().nonnegative(),
  anomalyRows: z.number().int().nonnegative(),
  mergedRows: z.number().int().nonnegative(),
  missingItemNumber: z.number().int().nonnegative(),
  withOriginalNumber: z.number().int().nonnegative(),
  withCarModel: z.number().int().nonnegative(),
  withType: z.number().int().nonnegative(),
  withPrice: z.number().int().nonnegative(),
  priceAnomalies: z.number().int().nonnegative(),
  lowConfidenceRows: z.number().int().nonnegative(),
  ocrPagesCount: z.number().int().nonnegative(),
  averageConfidence: z.number().min(0).max(1),
});
export type ExtractionMetricsDto = z.infer<typeof ExtractionMetricsDtoSchema>;

export const BaselineComparisonDtoSchema = z.object({
  label: z.string(),
  totalRows: z.number().int(),
  missingItemNumber: z.number().int(),
  withOriginalNumber: z.number().int(),
  withCarModel: z.number().int(),
  rawSupplierName: z.string().nullable(),
  supplierWrong: z.boolean(),
});
export type BaselineComparisonDto = z.infer<typeof BaselineComparisonDtoSchema>;

export const ExtractionLabRunResponseSchema = z.object({
  runId: z.string(),
  ranAt: z.string(),
  filename: z.string(),
  fileType: z.enum(['PDF', 'Excel', 'Word']),
  engine: ExtractionEngineKindSchema,
  pythonServiceConfigured: z.boolean(),
  durationMs: z.number().int().nonnegative(),
  metadata: ExtractionMetadataDtoSchema,
  metrics: ExtractionMetricsDtoSchema,
  baseline: BaselineComparisonDtoSchema.nullable(),
  pages: z.array(PageHealthDtoSchema),
  rows: z.array(LabRowDtoSchema),
});
export type ExtractionLabRunResponse = z.infer<typeof ExtractionLabRunResponseSchema>;

export const OverrideLabSupplierRequestSchema = z.object({
  runId: z.string().min(1),
  supplierName: z.string().trim().min(2).max(160),
  issuedAt: z.string().trim().optional().nullable(),
});
export type OverrideLabSupplierRequest = z.infer<typeof OverrideLabSupplierRequestSchema>;

export interface LabSnapshotRecord {
  id: string;
  label: string;
  ranAt: string;
  filename: string;
  engine: ExtractionEngineKind;
  durationMs: number;
  metrics: ExtractionMetricsDto;
  supplierName: string | null;
}
