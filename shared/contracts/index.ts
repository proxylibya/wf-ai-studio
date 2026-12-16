import { z } from 'zod';
import { ApiErrorSchema, type ApiError } from '../errors';

export {
  ForgotPasswordRequestSchema,
  ForgotPasswordResponseSchema,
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
  CatalogIdParamsSchema,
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

export {
  HomeOverviewResponseSchema,
  PART_SORT_KEYS,
  PartFamilyKeySchema,
  PartSearchQuerySchema,
  PartsSearchResponseSchema,
  PublicCatalogListResponseSchema,
  type FamilyStatDto,
  type GuestPartRowDto,
  type HomeOverviewResponse,
  type MerchantPartRowDto,
  type PartSortKey,
  type PartSearchQuery,
  type PartsSearchResponse,
  type PublicCatalogItemDto,
  type PublicCatalogListResponse,
  type SearchFilterOptionsDto,
  type SortDirection,
} from './parts';


export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export function createApiResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), data: dataSchema }),
    z.object({ ok: z.literal(false), error: ApiErrorSchema }),
  ]);
}
