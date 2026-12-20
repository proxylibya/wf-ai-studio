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

export {
  AddBookmarkRequestSchema,
  BookmarkMutationResponseSchema,
  BookmarkPartParamsSchema,
  CartListResponseSchema,
  type BookmarkMutationResponse,
  type BookmarkPartItemDto,
  type CartListResponse,
} from './bookmarks';

export {
  ContactSettingsSchema,
  SubmitContactRequestSchema,
  SubmitContactResponseSchema,
  type ContactSettingsDto,
  type SubmitContactRequest,
  type SubmitContactResponse,
} from './support';

export {
  ChangePasswordRequestSchema,
  UpdateProfileRequestSchema,
  type ChangePasswordRequest,
  type ChangePasswordResponse,
  type ProfileResponse,
  type ProfileUserDto,
  type UpdateProfileRequest,
} from './profile';

export {
  AdminListQuerySchema,
  AdminMergeSupplierRequestSchema,
  AdminPartPayloadSchema,
  AdminPlatformSettingsSchema,
  AdminUpdateCatalogMetadataRequestSchema,
  AdminUpdateUserRequestSchema,
  type AdminAuditLogItemDto,
  type AdminAuditLogsResponse,
  type AdminCatalogItemDto,
  type AdminContactMessageItemDto,
  type AdminContactMessagesResponse,
  type AdminDashboardStatsDto,
  type AdminFilesListResponse,
  type AdminListQuery,
  type AdminMergeSupplierRequest,
  type AdminPartItemDto,
  type AdminPartPayload,
  type AdminPartsListResponse,
  type AdminPlatformSettingsDto,
  type AdminSessionResponse,
  type AdminSupplierItemDto,
  type AdminSuppliersListResponse,
  type AdminUpdateCatalogMetadataRequest,
  type AdminUpdateUserRequest,
  type AdminUserItemDto,
  type AdminUsersListResponse,
  type AuditLogDetailDto,
} from './admin';

export {
  BaselineComparisonDtoSchema,
  ExtractionEngineKindSchema,
  ExtractionFlagCodeSchema,
  ExtractionLabRunResponseSchema,
  ExtractionMetadataDtoSchema,
  ExtractionMetricsDtoSchema,
  LabRowDtoSchema,
  OverrideLabSupplierRequestSchema,
  PageHealthDtoSchema,
  type BaselineComparisonDto,
  type ExtractionEngineKind,
  type ExtractionFlagCode,
  type ExtractionLabRunResponse,
  type ExtractionMetadataDto,
  type ExtractionMetricsDto,
  type LabRowDto,
  type LabSnapshotRecord,
  type OverrideLabSupplierRequest,
  type PageHealthDto,
} from './extraction-lab';

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export function createApiResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), data: dataSchema }),
    z.object({ ok: z.literal(false), error: ApiErrorSchema }),
  ]);
}
