import { PART_FAMILIES } from '../../../shared/constants';
import type {
  FamilyStatDto,
  PartSearchQuery,
  PartsSearchResponse,
} from '../../../shared/contracts/index';
import {
  sanitizeSearchQueryForViewer,
  toGuestPartRow,
  toMerchantPartRow,
} from '../domain/price-dto';
import { PartSearchRepository } from '../repository/part-search-repository';
import { SearchStatRepository } from '../repository/search-stat-repository';

interface SearchPartsDeps {
  searchRepo?: PartSearchRepository;
  statRepo?: SearchStatRepository;
}

function getLibyaTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tripoli',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function isActiveSearchQuery(query: PartSearchQuery): boolean {
  return Boolean(
    query.q.trim().length > 0 ||
      query.file ||
      query.family ||
      query.model ||
      query.type ||
      query.supplier.length > 0 ||
      query.minPrice ||
      query.maxPrice,
  );
}

async function recordSearchStat(
  repo: SearchStatRepository = new SearchStatRepository(),
): Promise<number> {
  return repo.incrementDay(getLibyaTodayIso());
}

export async function getTotalSearches(
  repo: SearchStatRepository = new SearchStatRepository(),
): Promise<number> {
  return repo.sumAll();
}

export async function countPartsByFamily(
  repo: PartSearchRepository = new PartSearchRepository(),
): Promise<FamilyStatDto[]> {
  const counts = await repo.countByFamily();
  return PART_FAMILIES.map((family) => ({
    key: family.key,
    labelAr: family.labelAr,
    count: counts[family.key] ?? 0,
  }));
}

export async function searchParts(
  rawQuery: PartSearchQuery,
  viewer: 'guest' | 'merchant',
  deps: SearchPartsDeps = {},
): Promise<PartsSearchResponse> {
  const searchRepo = deps.searchRepo ?? new PartSearchRepository();
  const statRepo = deps.statRepo ?? new SearchStatRepository();
  const query = sanitizeSearchQueryForViewer(rawQuery, viewer);

  if (isActiveSearchQuery(query)) {
    await recordSearchStat(statRepo);
  }

  const [{ rows, totalCount }, filters] = await Promise.all([
    searchRepo.search(query),
    searchRepo.getFilterOptions(),
  ]);

  if (viewer === 'guest') {
    return {
      viewer: 'guest',
      items: rows.map(toGuestPartRow),
      totalCount,
      page: query.page,
      pageSize: query.pageSize,
      filters,
    };
  }

  return {
    viewer: 'merchant',
    items: rows.map(toMerchantPartRow),
    totalCount,
    page: query.page,
    pageSize: query.pageSize,
    filters,
  };
}
