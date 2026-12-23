import { NextRequest } from 'next/server';
import { kickCatalogQueue, listMyCatalogs } from '../../../modules/catalogs/index';
import type { CatalogListResponse } from '../../../shared/contracts/index';
import { jsonOk } from '../auth/_helpers';
import { guardMerchantRequest, toCatalogItemDto } from './_dto';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await guardMerchantRequest(req);
  if (!auth.ok) return auth.response;
  const result = await listMyCatalogs(auth.userId);
  if (result.items.some((item) => item.status === 'uploaded')) {
    kickCatalogQueue();
  }
  const data: CatalogListResponse = {
    items: result.items.map(toCatalogItemDto),
    quota: result.quota,
  };
  return jsonOk(data);
}
