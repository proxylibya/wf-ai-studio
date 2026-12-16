import { countCatalogs, listPublicCatalogs } from '../../../modules/catalogs/index';
import { countParts, countPartsByFamily, getTotalSearches } from '../../../modules/parts/index';
import { countUsers } from '../../../modules/users/index';
import type { HomeOverviewResponse } from '../../../shared/contracts/index';
import { jsonOk } from '../auth/_helpers';
import { toPublicCatalogDto } from '../catalogs/_dto';

export async function GET() {
  const [usersCount, catalogsCount, partsCount, searchesCount, latestCatalogs, families] =
    await Promise.all([
      countUsers(),
      countCatalogs(),
      countParts(),
      getTotalSearches(),
      listPublicCatalogs(3),
      countPartsByFamily(),
    ]);

  const data: HomeOverviewResponse = {
    stats: {
      usersCount,
      catalogsCount,
      partsCount,
      searchesCount,
    },
    latestCatalogs: latestCatalogs.map(toPublicCatalogDto),
    families,
  };
  return jsonOk(data);
}
