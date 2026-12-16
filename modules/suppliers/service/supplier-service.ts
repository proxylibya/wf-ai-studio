import { normalizeSupplierName } from '../domain/normalize-supplier';
import { SupplierRepository, type SupplierRecord } from '../repository/supplier-repository';

export async function upsertSupplierByName(
  rawName: string,
  repo: SupplierRepository = new SupplierRepository(),
): Promise<SupplierRecord | null> {
  const normalized = normalizeSupplierName(rawName);
  if (!normalized) return null;
  return repo.findOrCreateByName(normalized);
}

export async function getSupplierNames(
  ids: string[],
  repo: SupplierRepository = new SupplierRepository(),
): Promise<Map<string, string>> {
  return repo.findNamesByIds(ids);
}
