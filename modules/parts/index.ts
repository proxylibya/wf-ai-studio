export { splitCarModelFromName } from './domain/car-model';
export { assignFamily } from './domain/family';
export { normalizePrice } from './domain/price';
export { sanitizeSearchQueryForViewer, toGuestPartRow, toMerchantPartRow, type PartSearchRawRow } from './domain/price-dto';
export { PartRepository, type CartPartSummary, type PartRecord } from './repository/part-repository';
export { countParts, countPartsByCatalogs, getPartsByIds, saveExtractedParts } from './service/part-service';
export { countPartsByFamily, getTotalSearches, searchParts } from './service/part-search-service';
export {
  adminCreatePart,
  adminGetPartById,
  adminListParts,
  adminUpdatePart,
  listPartIdsByCatalog,
  reassignCatalogPartsSupplier,
  type AdminPartActionResult,
} from './service/part-admin-service';

export const PARTS_MODULE_READY = true;
