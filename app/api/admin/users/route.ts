import { NextRequest } from 'next/server';
import { adminListUsers } from '../../../../modules/users/index';
import { handleAdminPagedGet, toAdminUserDto } from '../_guard';

export async function GET(req: NextRequest) {
  return handleAdminPagedGet(req, async (query) => {
    const { items, totalCount } = await adminListUsers(query);
    return { items: items.map(toAdminUserDto), totalCount };
  });
}
