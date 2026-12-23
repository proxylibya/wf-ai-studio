import { z } from 'zod';
import {
  CATALOG_STATUSES,
  LIBYAN_CITIES,
  LIMITS,
  METADATA_SOURCES,
  PAGE_SIZE_OPTIONS,
  USER_ROLES,
  USER_STATUSES,
} from '../constants';
import { AuthUserSummarySchema } from './auth';
import { PartFamilyKeySchema } from './parts';

const PageSizeSchema = z.coerce
  .number()
  .int()
  .refine((v): v is (typeof PAGE_SIZE_OPTIONS)[number] => v === 20 || v === 50 || v === 100)
  .default(20);

export const AdminListQuerySchema = z.object({
  q: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: PageSizeSchema,
  sort: z.string().trim().default('createdAt'),
  dir: z.enum(['asc', 'desc']).default('desc'),
});
export type AdminListQuery = z.infer<typeof AdminListQuerySchema>;

const AdminSessionResponseSchema = z.object({
  user: AuthUserSummarySchema.nullable(),
  mustChangePassword: z.boolean(),
});
export type AdminSessionResponse = z.infer<typeof AdminSessionResponseSchema>;

const AdminDashboardStatsSchema = z.object({
  usersCount: z.number().int().nonnegative(),
  catalogsCount: z.number().int().nonnegative(),
  partsCount: z.number().int().nonnegative(),
  searchesCount: z.number().int().nonnegative(),
  contactMessagesCount: z.number().int().nonnegative(),
  suppliersCount: z.number().int().nonnegative(),
});
export type AdminDashboardStatsDto = z.infer<typeof AdminDashboardStatsSchema>;

const AdminUserItemSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  phone: z.string(),
  city: z.string(),
  shopName: z.string().nullable(),
  role: z.enum(USER_ROLES),
  status: z.enum(USER_STATUSES),
  monthlyQuotaOverride: z.number().int().nullable(),
  activeQuotaOverride: z.number().int().nullable(),
  deletedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type AdminUserItemDto = z.infer<typeof AdminUserItemSchema>;

const AdminUsersListResponseSchema = z.object({
  items: z.array(AdminUserItemSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int(),
});
export type AdminUsersListResponse = z.infer<typeof AdminUsersListResponseSchema>;

export const AdminUpdateUserRequestSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  city: z.enum(LIBYAN_CITIES).optional(),
  shopName: z.string().trim().max(120).nullable().optional(),
  status: z.enum(USER_STATUSES).optional(),
  monthlyQuotaOverride: z.number().int().min(1).max(LIMITS.ADMIN_MONTHLY_OVERRIDE).nullable().optional(),
  activeQuotaOverride: z.number().int().min(1).max(LIMITS.ADMIN_ACTIVE_OVERRIDE).nullable().optional(),
});
export type AdminUpdateUserRequest = z.infer<typeof AdminUpdateUserRequestSchema>;

const AdminCatalogItemSchema = z.object({
  id: z.string(),
  userId: z.string(),
  ownerName: z.string(),
  ownerPhone: z.string(),
  supplierId: z.string().nullable(),
  supplierName: z.string().nullable(),
  issuedAt: z.string().nullable(),
  firstPageMetadataIncomplete: z.boolean(),
  supplierSource: z.enum(METADATA_SOURCES).nullable(),
  issuedAtSource: z.enum(METADATA_SOURCES).nullable(),
  supplierWarning: z.string().nullable(),
  headerPhones: z.array(z.string()).optional(),
  headerFingerprint: z.string().nullable().optional(),
  originalFilename: z.string(),
  fileType: z.enum(['Excel', 'PDF', 'Word']),
  fileSizeBytes: z.number().int().nonnegative(),
  status: z.enum(CATALOG_STATUSES),
  partsCount: z.number().int().nonnegative(),
  processingError: z.string().nullable(),
  uploadedAt: z.string(),
  createdAt: z.string(),
});
export type AdminCatalogItemDto = z.infer<typeof AdminCatalogItemSchema>;

export const AdminUpdateCatalogMetadataRequestSchema = z.object({
  supplierName: z.string().trim().min(2, 'اسم المورد مطلوب').max(160),
  issuedAt: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ الإصدار يجب أن يكون بصيغة YYYY-MM-DD').nullable().optional(),
});
export type AdminUpdateCatalogMetadataRequest = z.infer<typeof AdminUpdateCatalogMetadataRequestSchema>;

const AdminFilesListResponseSchema = z.object({
  items: z.array(AdminCatalogItemSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int(),
});
export type AdminFilesListResponse = z.infer<typeof AdminFilesListResponseSchema>;

const AdminSupplierItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  mergedIntoId: z.string().nullable(),
  catalogsCount: z.number().int().nonnegative(),
  partsCount: z.number().int().nonnegative(),
  createdAt: z.string(),
});
export type AdminSupplierItemDto = z.infer<typeof AdminSupplierItemSchema>;

const AdminSuppliersListResponseSchema = z.object({
  items: z.array(AdminSupplierItemSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int(),
});
export type AdminSuppliersListResponse = z.infer<typeof AdminSuppliersListResponseSchema>;

export const AdminMergeSupplierRequestSchema = z.object({
  sourceSupplierId: z.string().min(1),
  targetSupplierId: z.string().min(1),
});
export type AdminMergeSupplierRequest = z.infer<typeof AdminMergeSupplierRequestSchema>;

const AdminPartItemSchema = z.object({
  id: z.string(),
  catalogId: z.string(),
  catalogName: z.string(),
  supplierId: z.string(),
  supplierName: z.string(),
  itemNumber: z.string(),
  itemName: z.string(),
  carModel: z.string().nullable(),
  originalNumber: z.string(),
  type: z.string(),
  pricePrimary: z.string().nullable(),
  priceSecondaryAmount: z.string().nullable(),
  priceSecondaryLabel: z.string().nullable(),
  family: PartFamilyKeySchema,
  createdAt: z.string(),
});
export type AdminPartItemDto = z.infer<typeof AdminPartItemSchema>;

const AdminPartsListResponseSchema = z.object({
  items: z.array(AdminPartItemSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int(),
  suppliers: z.array(z.object({ id: z.string(), name: z.string() })),
  catalogs: z.array(z.object({ id: z.string(), originalFilename: z.string() })),
});
export type AdminPartsListResponse = z.infer<typeof AdminPartsListResponseSchema>;

export const AdminPartPayloadSchema = z.object({
  supplierId: z.string().min(1, 'المورد مطلوب'),
  catalogId: z.string().optional(),
  itemNumber: z.string().trim().min(1, 'رقم الصنف مطلوب').max(120),
  itemName: z.string().trim().min(1, 'اسم الصنف مطلوب').max(250),
  carModel: z.string().trim().max(120).nullable().optional(),
  originalNumber: z.string().trim().min(1, 'الرقم الأصلي مطلوب').max(120),
  type: z.string().trim().min(1, 'النوع مطلوب').max(120),
  family: PartFamilyKeySchema,
  pricePrimary: z.string().trim().nullable().optional(),
  priceSecondaryAmount: z.string().trim().nullable().optional(),
  priceSecondaryLabel: z.string().trim().max(60).nullable().optional(),
});
export type AdminPartPayload = z.infer<typeof AdminPartPayloadSchema>;

const LIBYAN_E164_REGEX = /^\+218[1-9]\d{7,8}$/;
const isLibyanPhone = (val: string) => LIBYAN_E164_REGEX.test(val.replace(/[\s()-]+/g, '').trim());

export const AdminPlatformSettingsSchema = z.object({
  smsEnabled: z.boolean(),
  signupOtpRequired: z.boolean(),
  passwordResetOtpRequired: z.boolean(),
  contactPhone: z
    .string()
    .trim()
    .min(5)
    .max(40)
    .refine(isLibyanPhone, 'هاتف التواصل يجب أن يكون ليبيا بصيغة +218'),
  contactWhatsapp: z
    .string()
    .trim()
    .min(5)
    .max(40)
    .refine(isLibyanPhone, 'واتساب التواصل يجب أن يكون ليبيا بصيغة +218'),
  contactAddress: z.string().trim().min(3).max(200),
  contactHours: z.string().trim().min(3).max(200),
});
export type AdminPlatformSettingsDto = z.infer<typeof AdminPlatformSettingsSchema>;

const AdminContactMessageItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
  body: z.string(),
  createdAt: z.string(),
});
export type AdminContactMessageItemDto = z.infer<typeof AdminContactMessageItemSchema>;

const AdminContactMessagesResponseSchema = z.object({
  items: z.array(AdminContactMessageItemSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int(),
});
export type AdminContactMessagesResponse = z.infer<typeof AdminContactMessagesResponseSchema>;

const AuditLogDetailSchema = z.object({
  summary: z.string(),
  before: z.record(z.string(), z.unknown()).optional(),
  after: z.record(z.string(), z.unknown()).optional(),
  note: z.string().optional(),
});
export type AuditLogDetailDto = z.infer<typeof AuditLogDetailSchema>;

const AdminAuditLogItemSchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorName: z.string(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  detail: AuditLogDetailSchema.nullable(),
  createdAt: z.string(),
});
export type AdminAuditLogItemDto = z.infer<typeof AdminAuditLogItemSchema>;

const AdminAuditLogsResponseSchema = z.object({
  items: z.array(AdminAuditLogItemSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int(),
});
export type AdminAuditLogsResponse = z.infer<typeof AdminAuditLogsResponseSchema>;
