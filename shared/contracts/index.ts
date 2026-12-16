import { z } from 'zod';
import { ApiErrorSchema, type ApiError } from '../errors';

export {
  AuthUserSummarySchema,
  ForgotPasswordRequestSchema,
  ForgotPasswordResponseSchema,
  OtpSettingsSchema,
  SessionInfoResponseSchema,
  SignInRequestSchema,
  SignInResponseSchema,
  SignUpRequestSchema,
  SignUpResponseSchema,
  type AuthUserSummary,
  type ForgotPasswordRequest,
  type ForgotPasswordResponse,
  type SessionInfoResponse,
  type SignInRequest,
  type SignInResponse,
  type SignUpRequest,
  type SignUpResponse,
} from './auth';

export {
  CatalogFileTypeSchema,
  CatalogIdParamsSchema,
  CatalogItemSchema,
  CatalogListResponseSchema,
  DeleteCatalogResponseSchema,
  DuplicateCatalogInfoSchema,
  QuotaSummarySchema,
  RetryCatalogResponseSchema,
  UploadCatalogSuccessSchema,
  UploadDuplicateErrorResponseSchema,
  type CatalogFileTypeDto,
  type CatalogItemDto,
  type CatalogListResponse,
  type DeleteCatalogResponse,
  type DuplicateCatalogInfoDto,
  type QuotaSummaryDto,
  type RetryCatalogResponse,
  type UploadCatalogSuccess,
  type UploadDuplicateErrorResponse,
} from './catalogs';

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export function createApiResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), data: dataSchema }),
    z.object({ ok: z.literal(false), error: ApiErrorSchema }),
  ]);
}
