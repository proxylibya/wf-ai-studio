import { z } from 'zod';
import { CATALOG_STATUSES, METADATA_SOURCES } from '../constants';
import { ApiErrorSchema } from '../errors';

export const CatalogFileTypeSchema = z.enum(['Excel', 'PDF', 'Word']);
export type CatalogFileTypeDto = z.infer<typeof CatalogFileTypeSchema>;

const QuotaSummarySchema = z.object({
  monthlyUsed: z.number().int().nonnegative(),
  monthlyLimit: z.number().int().positive(),
  monthlyRemaining: z.number().int().nonnegative(),
  activeUsed: z.number().int().nonnegative(),
  activeLimit: z.number().int().positive(),
  activeRemaining: z.number().int().nonnegative(),
});
export type QuotaSummaryDto = z.infer<typeof QuotaSummarySchema>;

const CatalogItemSchema = z.object({
  id: z.string().uuid(),
  originalFilename: z.string(),
  fileType: CatalogFileTypeSchema,
  fileSizeBytes: z.number().int().nonnegative(),
  status: z.enum(CATALOG_STATUSES),
  supplierName: z.string().nullable(),
  partsCount: z.number().int().nonnegative(),
  issuedAt: z.string().nullable(),
  firstPageMetadataIncomplete: z.boolean(),
  supplierSource: z.enum(METADATA_SOURCES).nullable(),
  issuedAtSource: z.enum(METADATA_SOURCES).nullable(),
  supplierWarning: z.string().nullable(),
  uploadedAt: z.string(),
  processingError: z.string().nullable(),
});
export type CatalogItemDto = z.infer<typeof CatalogItemSchema>;

const DuplicateCatalogInfoSchema = z.object({
  id: z.string().uuid(),
  originalFilename: z.string(),
  uploadedAt: z.string(),
});
export type DuplicateCatalogInfoDto = z.infer<typeof DuplicateCatalogInfoSchema>;

const CatalogListResponseSchema = z.object({
  items: z.array(CatalogItemSchema),
  quota: QuotaSummarySchema,
});
export type CatalogListResponse = z.infer<typeof CatalogListResponseSchema>;

const UploadCatalogSuccessSchema = z.object({
  catalog: CatalogItemSchema,
  quota: QuotaSummarySchema,
});
export type UploadCatalogSuccess = z.infer<typeof UploadCatalogSuccessSchema>;

const UploadDuplicateErrorResponseSchema = z.object({
  ok: z.literal(false),
  error: ApiErrorSchema,
  duplicateOf: DuplicateCatalogInfoSchema.optional(),
});
export type UploadDuplicateErrorResponse = z.infer<typeof UploadDuplicateErrorResponseSchema>;

export const CatalogIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const DeleteCatalogResponseSchema = z.object({
  id: z.string().uuid(),
  quota: QuotaSummarySchema,
});
export type DeleteCatalogResponse = z.infer<typeof DeleteCatalogResponseSchema>;

const RetryCatalogResponseSchema = z.object({
  catalog: CatalogItemSchema,
});
export type RetryCatalogResponse = z.infer<typeof RetryCatalogResponseSchema>;
