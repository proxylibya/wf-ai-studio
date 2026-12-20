import { createApiError, type ApiError } from '../../../shared/errors';
import type {
  AdminListQuery,
  AdminPartItemDto,
  AdminPartPayload,
} from '../../../shared/contracts/index';
import { parseLibyanPriceAmount } from '../domain/price';
import { PartAdminRepository } from '../repository/part-admin-repository';

export type AdminPartActionResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

function resolveValidatedPrices(input: AdminPartPayload):
  | {
      ok: true;
      pricePrimary: string | null;
      priceSecondaryAmount: string | null;
      priceSecondaryLabel: string | null;
    }
  | { ok: false; error: ApiError } {
  const rawPrimary = input.pricePrimary?.trim() ?? '';
  const pricePrimary = rawPrimary.length > 0 ? parseLibyanPriceAmount(rawPrimary) : null;
  if (rawPrimary.length > 0 && pricePrimary === null) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'صيغة السعر الأساسي غير صالحة (أرقام بالدينار الليبي فقط)'),
    };
  }
  const rawSecondary = input.priceSecondaryAmount?.trim() ?? '';
  const priceSecondaryAmount = rawSecondary.length > 0 ? parseLibyanPriceAmount(rawSecondary) : null;
  if (rawSecondary.length > 0 && priceSecondaryAmount === null) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'صيغة السعر الثاني غير صالحة (أرقام بالدينار الليبي فقط)'),
    };
  }
  const trimmedLabel = input.priceSecondaryLabel?.trim() ?? '';
  const priceSecondaryLabel = priceSecondaryAmount ? (trimmedLabel || 'السعر الثاني') : null;
  return { ok: true, pricePrimary, priceSecondaryAmount, priceSecondaryLabel };
}

export async function adminListParts(
  query: AdminListQuery,
  repo: PartAdminRepository = new PartAdminRepository(),
): Promise<{ items: AdminPartItemDto[]; totalCount: number }> {
  return repo.list(query);
}

export async function adminGetPartById(
  partId: string,
  repo: PartAdminRepository = new PartAdminRepository(),
): Promise<AdminPartItemDto | null> {
  return repo.findById(partId);
}

function buildPartMutationValues(
  payload: AdminPartPayload,
  prices: {
    pricePrimary: string | null;
    priceSecondaryAmount: string | null;
    priceSecondaryLabel: string | null;
  },
) {
  return {
    supplierId: payload.supplierId,
    itemNumber: payload.itemNumber.trim(),
    itemName: payload.itemName.trim(),
    carModel: payload.carModel?.trim() || null,
    originalNumber: payload.originalNumber.trim(),
    type: payload.type.trim(),
    family: payload.family,
    pricePrimary: prices.pricePrimary,
    priceSecondaryAmount: prices.priceSecondaryAmount,
    priceSecondaryLabel: prices.priceSecondaryLabel,
  };
}

export async function adminCreatePart(
  payload: AdminPartPayload & { catalogId: string },
  repo: PartAdminRepository = new PartAdminRepository(),
): Promise<AdminPartActionResult<AdminPartItemDto>> {
  const prices = resolveValidatedPrices(payload);
  if (!prices.ok) return prices;
  const id = await repo.insertManual({
    catalogId: payload.catalogId,
    ...buildPartMutationValues(payload, prices),
  });
  const created = await repo.findById(id);
  if (!created) {
    return { ok: false, error: createApiError('INTERNAL_ERROR', 'تعذر قراءة القطعة بعد إنشائها') };
  }
  return { ok: true, data: created };
}

export async function adminUpdatePart(
  partId: string,
  payload: AdminPartPayload,
  repo: PartAdminRepository = new PartAdminRepository(),
): Promise<AdminPartActionResult<{ before: AdminPartItemDto; after: AdminPartItemDto }>> {
  const before = await repo.findById(partId);
  if (!before) {
    return { ok: false, error: createApiError('NOT_FOUND', 'القطعة غير موجودة') };
  }
  const prices = resolveValidatedPrices(payload);
  if (!prices.ok) return prices;
  const ok = await repo.updatePart(partId, {
    ...(payload.catalogId ? { catalogId: payload.catalogId } : {}),
    ...buildPartMutationValues(payload, prices),
  });
  if (!ok) return { ok: false, error: createApiError('NOT_FOUND', 'القطعة غير موجودة') };
  const after = await repo.findById(partId);
  if (!after) return { ok: false, error: createApiError('NOT_FOUND', 'القطعة غير موجودة') };
  return { ok: true, data: { before, after } };
}

export async function listPartIdsByCatalog(
  catalogId: string,
  repo: PartAdminRepository = new PartAdminRepository(),
): Promise<string[]> {
  return repo.listIdsByCatalog(catalogId);
}

export async function reassignCatalogPartsSupplier(
  catalogId: string,
  supplierId: string,
  repo: PartAdminRepository = new PartAdminRepository(),
): Promise<void> {
  await repo.reassignSupplierForCatalog(catalogId, supplierId);
}
