import { listPublicCatalogs } from '../../../../modules/catalogs/index';
import type { PublicCatalogListResponse } from '../../../../shared/contracts/index';
import { jsonOk } from '../../auth/_helpers';
import { toPublicCatalogDto } from '../_dto';

export async function GET() {
  const items = await listPublicCatalogs();
  const data: PublicCatalogListResponse = {
    items: items.map(toPublicCatalogDto),
    totalCount: items.length,
  };
  return jsonOk(data);
}
