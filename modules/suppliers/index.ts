export { normalizeSupplierName } from './domain/normalize-supplier';
export { SupplierRepository, type SupplierRecord } from './repository/supplier-repository';
export { getSupplierNames, upsertSupplierByName } from './service/supplier-service';

export const SUPPLIERS_MODULE_READY = true;
