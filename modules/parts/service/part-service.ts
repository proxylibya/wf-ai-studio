import { assignFamily } from '../domain/family';
import { splitCarModelFromName } from '../domain/car-model';
import { normalizePrice, type PriceCandidateInput } from '../domain/price';
import { PartRepository, type CartPartSummary, type NewPartInsert } from '../repository/part-repository';

export interface ExtractedPartRowInput {
  pageNumber: number;
  rowNumber: number;
  itemNumber: string;
  itemName: string;
  carModel: string;
  originalNumber: string;
  type: string;
  priceCandidates: PriceCandidateInput[];
}

export async function saveExtractedParts(
  catalogId: string,
  supplierId: string | null,
  rows: ExtractedPartRowInput[],
  repo: PartRepository = new PartRepository(),
): Promise<number> {
  const prepared: NewPartInsert[] = rows.map((row) => {
    const { itemName, carModel } = splitCarModelFromName(row.itemName, row.carModel);
    const family = assignFamily(itemName, row.type);
    const price = normalizePrice(row.priceCandidates);
    return {
      catalogId,
      supplierId,
      itemNumber: row.itemNumber,
      itemName,
      carModel,
      originalNumber: row.originalNumber,
      type: row.type,
      pricePrimary: price.pricePrimary,
      priceSecondaryAmount: price.priceSecondaryAmount,
      priceSecondaryLabel: price.priceSecondaryLabel,
      family,
      familyPage: row.pageNumber,
      rowNumber: row.rowNumber,
    };
  });
  return repo.replaceCatalogParts(catalogId, prepared);
}

export async function countPartsByCatalogs(
  catalogIds: string[],
  repo: PartRepository = new PartRepository(),
): Promise<Map<string, number>> {
  return repo.countByCatalogIds(catalogIds);
}

export async function countParts(repo: PartRepository = new PartRepository()): Promise<number> {
  return repo.countAllActive();
}

export async function getPartsByIds(
  partIds: string[],
  repo: PartRepository = new PartRepository(),
): Promise<CartPartSummary[]> {
  return repo.findActiveSummariesByIds(partIds);
}
