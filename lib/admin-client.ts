import type {
  AdminAuditLogsResponse,
  AdminContactMessagesResponse,
  AdminDashboardStatsDto,
  AdminListQuery,
  AdminPlatformSettingsDto,
  AdminSessionResponse,
  ApiResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
} from '../shared/contracts/index';

export function buildAdminListSearch(query: Partial<AdminListQuery>): string {
  const sp = new URLSearchParams();
  if (query.q) sp.set('q', query.q);
  if (query.page) sp.set('page', String(query.page));
  if (query.pageSize) sp.set('pageSize', String(query.pageSize));
  if (query.sort) sp.set('sort', query.sort);
  if (query.dir) sp.set('dir', query.dir);
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: 'no-store', ...init });
  return (await res.json()) as ApiResponse<T>;
}

export function fetchAdminSession(): Promise<ApiResponse<AdminSessionResponse>> {
  return apiJson<AdminSessionResponse>('/api/auth/admin/session');
}

export function changeAdminPasswordRequest(
  payload: ChangePasswordRequest,
): Promise<ApiResponse<ChangePasswordResponse>> {
  return apiJson<ChangePasswordResponse>('/api/auth/admin/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchAdminDashboard(): Promise<ApiResponse<AdminDashboardStatsDto>> {
  return apiJson<AdminDashboardStatsDto>('/api/admin/dashboard');
}

export function fetchAdminSettings(): Promise<ApiResponse<AdminPlatformSettingsDto>> {
  return apiJson<AdminPlatformSettingsDto>('/api/admin/settings');
}

export function saveAdminSettings(
  payload: AdminPlatformSettingsDto,
): Promise<ApiResponse<AdminPlatformSettingsDto>> {
  return apiJson<AdminPlatformSettingsDto>('/api/admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchAdminContactMessages(
  query: Partial<AdminListQuery>,
): Promise<ApiResponse<AdminContactMessagesResponse>> {
  return apiJson<AdminContactMessagesResponse>(`/api/admin/contact-messages${buildAdminListSearch(query)}`);
}

export function fetchAdminAuditLogs(
  query: Partial<AdminListQuery>,
): Promise<ApiResponse<AdminAuditLogsResponse>> {
  return apiJson<AdminAuditLogsResponse>(`/api/admin/audit-log${buildAdminListSearch(query)}`);
}
