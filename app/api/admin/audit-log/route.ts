import { NextRequest } from 'next/server';
import { getAuditLogs } from '../../../../modules/admin/index';
import { handleAdminPagedGet } from '../_guard';

export async function GET(req: NextRequest) {
  return handleAdminPagedGet(req, (query) => getAuditLogs(query));
}
