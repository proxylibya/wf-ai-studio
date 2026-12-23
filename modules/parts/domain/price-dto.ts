import type { PartFamilyKey } from '../../../shared/constants';
import type {
  GuestPartRowDto,
  MerchantPartRowDto,
  PartSearchQuery,
} from '../../../shared/contracts/index';

export interface NewPartInsert {
  catalogId: string;
  supplierId: string | null;
  itemNumber: string;
  itemName: string;
  carModel: string | null;
  originalNumber: string;
  type: string;
  pricePrimary: string | null;
  priceSecondaryAmount: string | null;
  priceSecondaryLabel: string | null;
  family: PartFamilyKey;
  familyPage: number;
  rowNumber: number;
}

export interface PartRecord extends NewPartInsert {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CartPartSummary {
  id: string;
  catalogId: string;
  supplierId: string | null;
  itemNumber: string;
  itemName: string;
  carModel: string | null;
  originalNumber: string;
  type: string;
  family: PartFamilyKey;
  createdAt: Date;
}

export interface PartSearchRawRow {
  id: string;
  catalogId: string;
  supplierId: string | null;
  itemNumber: string;
  itemName: string;
  carModel: string | null;
  originalNumber: string;
  type: string;
  pricePrimary: string | null;
  priceSecondaryAmount: string | null;
  priceSecondaryLabel: string | null;
  supplierName: string;
  family: PartFamilyKey;
  createdAt: Date;
}

export function sanitizeSearchQueryForViewer(
  query: PartSearchQuery,
  viewer: 'guest' | 'merchant',
): PartSearchQuery {
  if (viewer === 'merchant') return query;
  const sort = query.sort === 'pricePrimary' ? 'createdAt' : query.sort;
  return {
    q: query.q,
    ...(query.file ? { file: query.file } : {}),
    ...(query.family ? { family: query.family } : {}),
    ...(query.model ? { model: query.model } : {}),
    ...(query.type ? { type: query.type } : {}),
    supplier: query.supplier,
    sort,
    dir: query.dir,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export function toGuestPartRow(row: PartSearchRawRow): GuestPartRowDto {
  return {
    id: row.id,
    catalogId: row.catalogId,
    supplierId: row.supplierId ?? '',
    itemNumber: row.itemNumber,
    itemName: row.itemName,
    carModel: row.carModel,
    originalNumber: row.originalNumber,
    type: row.type,
    supplierName: row.supplierName,
    family: row.family,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toMerchantPartRow(row: PartSearchRawRow): MerchantPartRowDto {
  return {
    ...toGuestPartRow(row),
    pricePrimary: row.pricePrimary,
    priceSecondaryAmount: row.priceSecondaryAmount,
    priceSecondaryLabel: row.priceSecondaryLabel,
  };
}

export { formatPriceDisplay } from '../../../shared/format';
