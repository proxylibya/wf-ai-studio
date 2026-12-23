import { NextRequest } from 'next/server';
import { kickCatalogQueue, retryMyCatalog } from '../../../../../modules/catalogs/index';
import type { RetryCatalogResponse } from '../../../../../shared/contracts/index';
import { jsonErr, jsonOk } from '../../../auth/_helpers';
import { guardMerchantCatalogAction, toCatalogItemDto } from '../../_dto';

export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardMerchantCatalogAction(req, context);
  if (!guard.ok) return guard.response;
  const result = await retryMyCatalog(guard.catalogId, guard.userId);
  if (!result.ok) return jsonErr(result.error);
  kickCatalogQueue();
  const data: RetryCatalogResponse = { catalog: toCatalogItemDto(result.data.catalog) };
  return jsonOk(data);
}
