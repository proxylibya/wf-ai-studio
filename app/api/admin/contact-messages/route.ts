import { NextRequest } from 'next/server';
import { adminListContactMessages } from '../../../../modules/support/index';
import { handleAdminPagedGet } from '../_guard';

export async function GET(req: NextRequest) {
  return handleAdminPagedGet(req, async (query) => {
    const result = await adminListContactMessages(query);
    return {
      totalCount: result.totalCount,
      items: result.items.map((item) => ({
        id: item.id,
        name: item.name,
        phone: item.phone,
        body: item.body,
        createdAt: item.createdAt.toISOString(),
      })),
    };
  });
}
