import { z } from 'zod';
import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '../shared/constants';
import {
  HomeOverviewResponseSchema,
  PART_SORT_KEYS,
  PartFamilyKeySchema,
  PartsSearchResponseSchema,
  PublicCatalogListResponseSchema,
  createApiResponseSchema,
  type ApiResponse,
  type HomeOverviewResponse,
  type PartSearchQuery,
  type PartSortKey,
  type PartsSearchResponse,
  type PublicCatalogListResponse,
  type SortDirection,
} from '../shared/contracts/index';

function parsePageSize(raw: string | null): PageSizeOption {
  const num = Number(raw);
  return PAGE_SIZE_OPTIONS.includes(num as PageSizeOption)
    ? (num as PageSizeOption)
    : PAGE_SIZE_OPTIONS[0];
}

function parseSortKey(raw: string | null): PartSortKey {
  if (raw && PART_SORT_KEYS.includes(raw as PartSortKey)) {
    return raw as PartSortKey;
  }
  return 'createdAt';
}

function parseSortDir(raw: string | null): SortDirection {
  return raw === 'asc' ? 'asc' : 'desc';
}

export type SearchQueryPatch = {
  [K in keyof PartSearchQuery]?: PartSearchQuery[K] | undefined;
};

export function applySearchPatch(prev: PartSearchQuery, patch: SearchQueryPatch): PartSearchQuery {
  const next: PartSearchQuery = { ...prev, page: 1 };
  for (const key of Object.keys(patch) as Array<keyof PartSearchQuery>) {
    const val = patch[key];
    if (val === undefined) {
      delete next[key];
    } else {
      Object.assign(next, { [key]: val });
    }
  }
  return next;
}

export function parseSearchQueryFromUrl(sp: URLSearchParams): PartSearchQuery {
  const familyParsed = PartFamilyKeySchema.safeParse(sp.get('family') || undefined);
  const pageRaw = Number(sp.get('page'));
  const rawFile = sp.get('file');
  const fileParsed = rawFile ? z.string().uuid().safeParse(rawFile) : null;
  const file = fileParsed?.success ? fileParsed.data : undefined;
  const model = sp.get('model')?.trim() || undefined;
  const type = sp.get('type')?.trim() || undefined;
  const decimalPriceRe = /^\d+(?:\.\d{1,3})?$/;
  const rawMinPrice = sp.get('minPrice')?.trim();
  const rawMaxPrice = sp.get('maxPrice')?.trim();
  const minPrice = rawMinPrice && decimalPriceRe.test(rawMinPrice) ? rawMinPrice : undefined;
  const maxPrice = rawMaxPrice && decimalPriceRe.test(rawMaxPrice) ? rawMaxPrice : undefined;
  const supplier = sp
    .getAll('supplier')
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter((v) => z.string().uuid().safeParse(v).success);

  return {
    q: sp.get('q') ?? '',
    ...(file ? { file } : {}),
    ...(familyParsed.success ? { family: familyParsed.data } : {}),
    ...(model ? { model } : {}),
    ...(type ? { type } : {}),
    supplier,
    ...(minPrice ? { minPrice } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    sort: parseSortKey(sp.get('sort')),
    dir: parseSortDir(sp.get('dir')),
    page: Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1,
    pageSize: parsePageSize(sp.get('pageSize')),
  };
}

export function serializeSearchQuery(query: PartSearchQuery): URLSearchParams {
  const sp = new URLSearchParams();
  if (query.q.trim()) sp.set('q', query.q.trim());
  if (query.file) sp.set('file', query.file);
  if (query.family) sp.set('family', query.family);
  if (query.model) sp.set('model', query.model);
  if (query.type) sp.set('type', query.type);
  for (const id of query.supplier) sp.append('supplier', id);
  if (query.minPrice) sp.set('minPrice', query.minPrice);
  if (query.maxPrice) sp.set('maxPrice', query.maxPrice);
  if (query.sort !== 'createdAt') sp.set('sort', query.sort);
  if (query.dir !== 'desc') sp.set('dir', query.dir);
  if (query.page > 1) sp.set('page', String(query.page));
  if (query.pageSize !== PAGE_SIZE_OPTIONS[0]) sp.set('pageSize', String(query.pageSize));
  return sp;
}

export async function fetchContractJson<T extends z.ZodTypeAny>(
  url: string,
  schema: T,
  init?: RequestInit,
): Promise<ApiResponse<z.infer<T>>> {
  const res = await fetch(url, { cache: 'no-store', ...init });
  const raw: unknown = await res.json();
  const parsed = createApiResponseSchema(schema).safeParse(raw);
  if (parsed.success) return parsed.data as ApiResponse<z.infer<T>>;
  const issuePaths = parsed.error.issues
    .slice(0, 3)
    .map((i) => i.path.join('.'))
    .filter(Boolean)
    .join(', ');
  const suffix = issuePaths ? ` (${issuePaths})` : '';
  return { ok: false, error: { code: 'INTERNAL_ERROR', message: `استجابة غير صالحة من الخادم${suffix}` } };
}

export function fetchPartsSearch(
  query: PartSearchQuery,
  signal?: AbortSignal,
): Promise<ApiResponse<PartsSearchResponse>> {
  const qs = serializeSearchQuery(query).toString();
  return fetchContractJson(
    `/api/parts/search${qs ? `?${qs}` : ''}`,
    PartsSearchResponseSchema,
    signal ? { signal } : undefined,
  );
}

export function fetchPublicCatalogs(): Promise<ApiResponse<PublicCatalogListResponse>> {
  return fetchContractJson('/api/catalogs/public', PublicCatalogListResponseSchema);
}

export function fetchHomeOverview(): Promise<ApiResponse<HomeOverviewResponse>> {
  return fetchContractJson('/api/home', HomeOverviewResponseSchema);
}
