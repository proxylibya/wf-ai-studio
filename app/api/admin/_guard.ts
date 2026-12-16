import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '../../../modules/auth/index';
import type { AdminUserRecord, UserAccessRecord } from '../../../modules/users/index';
import {
  AdminListQuerySchema,
  type AdminListQuery,
  type AdminUserItemDto,
} from '../../../shared/contracts/index';
import { jsonErr, jsonOk } from '../auth/_helpers';

export type AdminRouteAuth =
  | { ok: true; admin: UserAccessRecord }
  | { ok: false; response: NextResponse };

export async function guardAdminRoute(req: NextRequest): Promise<AdminRouteAuth> {
  const guard = await requireAdminSession(req.headers.get('cookie'));
  if (!guard.ok) {
    return { ok: false, response: jsonErr(guard.error) };
  }
  return { ok: true, admin: guard.user };
}

export function parseAdminListQuery(req: NextRequest): AdminListQuery {
  const sp = req.nextUrl.searchParams;
  const parsed = AdminListQuerySchema.safeParse({
    q: sp.get('q') ?? '',
    page: sp.get('page') ?? 1,
    pageSize: sp.get('pageSize') ?? 20,
    sort: sp.get('sort') ?? 'createdAt',
    dir: sp.get('dir') ?? 'desc',
  });
  if (parsed.success) return parsed.data;
  return { q: '', page: 1, pageSize: 20, sort: 'createdAt', dir: 'desc' };
}

export async function handleAdminPagedGet<T>(
  req: NextRequest,
  load: (query: AdminListQuery) => Promise<{ items: T[]; totalCount: number }>,
): Promise<NextResponse> {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const query = parseAdminListQuery(req);
  const { items, totalCount } = await load(query);
  return jsonOk({ items, totalCount, page: query.page, pageSize: query.pageSize });
}

export function toAdminUserDto(row: AdminUserRecord): AdminUserItemDto {
  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone,
    city: row.city,
    shopName: row.shopName,
    role: row.role,
    status: row.status,
    monthlyQuotaOverride: row.monthlyQuotaOverride,
    activeQuotaOverride: row.activeQuotaOverride,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}
