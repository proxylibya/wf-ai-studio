import type {
  ApiResponse,
  CatalogListResponse,
  DeleteCatalogResponse,
  DuplicateCatalogInfoDto,
  QuotaSummaryDto,
  RetryCatalogResponse,
  UploadCatalogSuccess,
} from '../shared/contracts/index';
import type { ApiError } from '../shared/errors';

export type UploadClientResponse =
  | { ok: true; data: UploadCatalogSuccess }
  | { ok: false; error: ApiError; duplicateOf?: DuplicateCatalogInfoDto };

async function fetchCatalogJson<T>(url: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: 'no-store', ...init });
  return (await res.json()) as ApiResponse<T>;
}

export function fetchUploadQuota(): Promise<ApiResponse<QuotaSummaryDto>> {
  return fetchCatalogJson<QuotaSummaryDto>('/api/catalogs/quota');
}

export function fetchMyCatalogs(): Promise<ApiResponse<CatalogListResponse>> {
  return fetchCatalogJson<CatalogListResponse>('/api/catalogs');
}

export async function uploadCatalogFile(file: File): Promise<UploadClientResponse> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/catalogs/upload', { method: 'POST', body: form });
  return (await res.json()) as UploadClientResponse;
}

export function deleteMyCatalog(id: string): Promise<ApiResponse<DeleteCatalogResponse>> {
  return fetchCatalogJson<DeleteCatalogResponse>(`/api/catalogs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function retryMyCatalogUpload(id: string): Promise<ApiResponse<RetryCatalogResponse>> {
  return fetchCatalogJson<RetryCatalogResponse>(`/api/catalogs/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
  });
}
