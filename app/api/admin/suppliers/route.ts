import { NextRequest } from 'next/server';
import { adminListSuppliers } from '../../../../modules/suppliers/index';
import { handleAdminPagedGet } from '../_guard';

export async function GET(req: NextRequest) {
  return handleAdminPagedGet(req, async (query) => {
    const { items, totalCount } = await adminListSuppliers(query);
    return {
      totalCount,
      items: items.map((row) => ({
        id: row.id,
        name: row.name,
        mergedIntoId: row.mergedIntoId,
        catalogsCount: row.catalogsCount,
        partsCount: row.partsCount,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  });
}
