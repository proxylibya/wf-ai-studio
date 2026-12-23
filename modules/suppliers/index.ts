export { normalizeSupplierName } from './domain/normalize-supplier';
export {
  SupplierRepository,
  type AdminSupplierRow,
  type SupplierRecord,
} from './repository/supplier-repository';
export {
  adminListSuppliers,
  adminMergeSuppliers,
  countSuppliers,
  getSupplierNames,
  linkSupplierIdentitySignals,
  listActiveSupplierOptions,
  matchSupplierByFingerprintOrPhones,
  upsertSupplierByName,
} from './service/supplier-service';

export const SUPPLIERS_MODULE_READY = true;
