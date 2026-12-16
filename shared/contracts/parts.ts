import { z } from 'zod';
import { PAGE_SIZE_OPTIONS, PART_FAMILIES } from '../constants';
import { CatalogFileTypeSchema } from './catalogs';

export const PartFamilyKeySchema = z.enum(
  PART_FAMILIES.map((item) => item.key) as [
    (typeof PART_FAMILIES)[number]['key'],
    ...(typeof PART_FAMILIES)[number]['key'][],
  ],
);

export const PART_SORT_KEYS = [
  'itemNumber',
  'itemName',
  'carModel',
  'originalNumber',
  'pricePrimary',
  'supplierName',
  'createdAt',
] as const;

const PartSortKeySchema = z.enum(PART_SORT_KEYS);
export type PartSortKey = z.infer<typeof PartSortKeySchema>;

const SortDirectionSchema = z.enum(['asc', 'desc']);
export type SortDirection = z.infer<typeof SortDirectionSchema>;

const PartPageSizeSchema = z
  .union([z.literal(20), z.literal(50), z.literal(100)])
  .default(PAGE_SIZE_OPTIONS[0]);

export const PartSearchQuerySchema = z.object({
  q: z.string().trim().max(120).default(''),
  file: z.string().uuid().optional(),
  family: PartFamilyKeySchema.optional(),
  model: z.string().trim().max(120).optional(),
  type: z.string().trim().max(120).optional(),
  supplier: z.array(z.string().uuid()).default([]),
  minPrice: z.string().trim().regex(/^\d+(?:\.\d{1,3})?$/).optional(),
  maxPrice: z.string().trim().regex(/^\d+(?:\.\d{1,3})?$/).optional(),
  sort: PartSortKeySchema.default('createdAt'),
  dir: SortDirectionSchema.default('desc'),
  page: z.number().int().min(1).default(1),
  pageSize: PartPageSizeSchema,
});
export type PartSearchQuery = z.infer<typeof PartSearchQuerySchema>;

export const BasePartRowSchema = z.object({
  id: z.string().uuid(),
  catalogId: z.string().uuid(),
  supplierId: z.string().uuid(),
  itemNumber: z.string(),
  itemName: z.string(),
  carModel: z.string().nullable(),
  originalNumber: z.string(),
  type: z.string(),
  supplierName: z.string(),
  family: PartFamilyKeySchema,
  createdAt: z.string(),
});
export type GuestPartRowDto = z.infer<typeof BasePartRowSchema>;

const MerchantPartRowSchema = BasePartRowSchema.extend({
  pricePrimary: z.string().nullable(),
  priceSecondaryAmount: z.string().nullable(),
  priceSecondaryLabel: z.string().nullable(),
});
export type MerchantPartRowDto = z.infer<typeof MerchantPartRowSchema>;

const SearchFilterCatalogOptionSchema = z.object({
  id: z.string().uuid(),
  originalFilename: z.string(),
});

const SearchFilterSupplierOptionSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});

const SearchFilterOptionsSchema = z.object({
  models: z.array(z.string()),
  types: z.array(z.string()),
  catalogs: z.array(SearchFilterCatalogOptionSchema),
  suppliers: z.array(SearchFilterSupplierOptionSchema),
});
export type SearchFilterOptionsDto = z.infer<typeof SearchFilterOptionsSchema>;

const GuestPartsSearchResponseSchema = z.object({
  viewer: z.literal('guest'),
  items: z.array(BasePartRowSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: PartPageSizeSchema,
  filters: SearchFilterOptionsSchema,
});

const MerchantPartsSearchResponseSchema = z.object({
  viewer: z.literal('merchant'),
  items: z.array(MerchantPartRowSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: PartPageSizeSchema,
  filters: SearchFilterOptionsSchema,
});

export const PartsSearchResponseSchema = z.discriminatedUnion('viewer', [
  GuestPartsSearchResponseSchema,
  MerchantPartsSearchResponseSchema,
]);
export type PartsSearchResponse = z.infer<typeof PartsSearchResponseSchema>;

const PublicCatalogItemSchema = z.object({
  id: z.string().uuid(),
  originalFilename: z.string(),
  fileType: CatalogFileTypeSchema,
  supplierName: z.string().nullable(),
  partsCount: z.number().int().nonnegative(),
  issuedAt: z.string().nullable(),
  uploadedAt: z.string(),
  updatedAt: z.string(),
});
export type PublicCatalogItemDto = z.infer<typeof PublicCatalogItemSchema>;

export const PublicCatalogListResponseSchema = z.object({
  items: z.array(PublicCatalogItemSchema),
  totalCount: z.number().int().nonnegative(),
});
export type PublicCatalogListResponse = z.infer<typeof PublicCatalogListResponseSchema>;

const FamilyStatSchema = z.object({
  key: PartFamilyKeySchema,
  labelAr: z.string(),
  count: z.number().int().nonnegative(),
});
export type FamilyStatDto = z.infer<typeof FamilyStatSchema>;

export const HomeOverviewResponseSchema = z.object({
  stats: z.object({
    usersCount: z.number().int().nonnegative(),
    catalogsCount: z.number().int().nonnegative(),
    partsCount: z.number().int().nonnegative(),
    searchesCount: z.number().int().nonnegative(),
  }),
  latestCatalogs: z.array(PublicCatalogItemSchema),
  families: z.array(FamilyStatSchema),
});
export type HomeOverviewResponse = z.infer<typeof HomeOverviewResponseSchema>;
