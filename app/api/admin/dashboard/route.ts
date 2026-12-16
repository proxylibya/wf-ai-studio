import { NextRequest } from 'next/server';
import { getAdminDashboardStats } from '../../../../modules/admin/index';
import { countContactMessages } from '../../../../modules/support/index';
import { jsonOk } from '../../auth/_helpers';
import { guardAdminRoute } from '../_guard';

export async function GET(req: NextRequest) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const stats = await getAdminDashboardStats({ countContactMessages });
  return jsonOk(stats);
}
