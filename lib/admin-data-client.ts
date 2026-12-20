import type {
  AdminFilesListResponse,
  AdminListQuery,
  AdminMergeSupplierRequest,
  AdminPartItemDto,
  AdminPartPayload,
  AdminPartsListResponse,
  AdminSuppliersListResponse,
  AdminUpdateCatalogMetadataRequest,
  AdminUpdateUserRequest,
  AdminUserItemDto,
  AdminUsersListResponse,
  ApiResponse,
} from '../shared/contracts/index';
import { apiJson, buildAdminListSearch } from './admin-client';

export function fetchAdminUsers(query: Partial<AdminListQuery>): Promise<ApiResponse<AdminUsersListResponse>> {
  return apiJson<AdminUsersListResponse>(`/api/admin/users${buildAdminListSearch(query)}`);
}

export function updateAdminUserRequest(
  userId: string,
  payload: AdminUpdateUserRequest,
): Promise<ApiResponse<AdminUserItemDto>> {
  return apiJson<AdminUserItemDto>(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteAdminUserRequest(userId: string): Promise<ApiResponse<AdminUserItemDto>> {
  return apiJson<AdminUserItemDto>(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export function fetchAdminFiles(query: Partial<AdminListQuery>): Promise<ApiResponse<AdminFilesListResponse>> {
  return apiJson<AdminFilesListResponse>(`/api/admin/files${buildAdminListSearch(query)}`);
}

export function updateAdminFileMetadataRequest(
  catalogId: string,
  payload: AdminUpdateCatalogMetadataRequest,
): Promise<ApiResponse<{ id: string; supplierName: string; issuedAt: string | null; firstPageMetadataIncomplete: boolean }>> {
  return apiJson(`/api/admin/files/${encodeURIComponent(catalogId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteAdminFileRequest(catalogId: string): Promise<ApiResponse<{ id: string }>> {
  return apiJson<{ id: string }>(`/api/admin/files/${encodeURIComponent(catalogId)}`, {
    method: 'DELETE',
  });
}

export function reprocessAdminFileRequest(
  catalogId: string,
): Promise<ApiResponse<{ id: string; savedCount: number }>> {
  return apiJson<{ id: string; savedCount: number }>(
    `/api/admin/files/${encodeURIComponent(catalogId)}/reprocess`,
    { method: 'POST' },
  );
}

export function fetchAdminSuppliers(
  query: Partial<AdminListQuery>,
): Promise<ApiResponse<AdminSuppliersListResponse>> {
  return apiJson<AdminSuppliersListResponse>(`/api/admin/suppliers${buildAdminListSearch(query)}`);
}

export function mergeAdminSuppliersRequest(
  payload: AdminMergeSupplierRequest,
): Promise<ApiResponse<{ sourceSupplierId: string; targetSupplierId: string }>> {
  return apiJson<{ sourceSupplierId: string; targetSupplierId: string }>('/api/admin/suppliers/merge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchAdminParts(query: Partial<AdminListQuery>): Promise<ApiResponse<AdminPartsListResponse>> {
  return apiJson<AdminPartsListResponse>(`/api/admin/parts${buildAdminListSearch(query)}`);
}

export function createAdminPartRequest(payload: AdminPartPayload): Promise<ApiResponse<AdminPartItemDto>> {
  return apiJson<AdminPartItemDto>('/api/admin/parts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateAdminPartRequest(
  partId: string,
  payload: AdminPartPayload,
): Promise<ApiResponse<AdminPartItemDto>> {
  return apiJson<AdminPartItemDto>(`/api/admin/parts/${encodeURIComponent(partId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
