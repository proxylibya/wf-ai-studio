import { NextRequest } from 'next/server';
import { softDeleteMyCatalog } from '../../../../modules/catalogs/index';
import type { DeleteCatalogResponse } from '../../../../shared/contracts/index';
import { jsonErr, jsonOk } from '../../auth/_helpers';
import { guardMerchantCatalogAction } from '../_dto';

export const runtime = 'nodejs';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardMerchantCatalogAction(req, context);
  if (!guard.ok) return guard.response;
  const result = await softDeleteMyCatalog(guard.catalogId, guard.userId);
  if (!result.ok) return jsonErr(result.error);
  const data: DeleteCatalogResponse = result.data;
  return jsonOk(data);
}
