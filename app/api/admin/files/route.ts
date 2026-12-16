import { NextRequest } from 'next/server';
import { adminListCatalogs } from '../../../../modules/catalogs/index';
import { jsonOk } from '../../auth/_helpers';
import { guardAdminRoute, parseAdminListQuery } from '../_guard';

export async function GET(req: NextRequest) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const query = parseAdminListQuery(req);
  const { items, totalCount } = await adminListCatalogs(query);
  return jsonOk({
    items,
    totalCount,
    page: query.page,
    pageSize: query.pageSize,
  });
}
