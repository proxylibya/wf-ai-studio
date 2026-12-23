import type { AdminListQuery } from '../../../shared/contracts/index';
import { createApiError, type ApiError } from '../../../shared/errors';
import { normalizeSupplierName } from '../domain/normalize-supplier';
import {
  SupplierRepository,
  type AdminSupplierRow,
  type SupplierRecord,
} from '../repository/supplier-repository';

export async function upsertSupplierByName(
  rawName: string,
  repo: SupplierRepository = new SupplierRepository(),
): Promise<SupplierRecord | null> {
  const normalized = normalizeSupplierName(rawName);
  if (!normalized) return null;
  return repo.findOrCreateByName(normalized);
}

export async function matchSupplierByFingerprintOrPhones(
  input: { headerFingerprint?: string | null | undefined; headerPhones?: string[] | undefined },
  repo: SupplierRepository = new SupplierRepository(),
): Promise<{ supplier: SupplierRecord; source: 'header-fingerprint' | 'phone-match' } | null> {
  if (!input.headerFingerprint && (!input.headerPhones || input.headerPhones.length === 0)) {
    return null;
  }
  return repo.findByIdentitySignals(input);
}

export async function linkSupplierIdentitySignals(
  supplierId: string,
  input: { headerFingerprint?: string | null | undefined; headerPhones?: string[] | undefined },
  repo: SupplierRepository = new SupplierRepository(),
): Promise<SupplierRecord | null> {
  if (!input.headerFingerprint && (!input.headerPhones || input.headerPhones.length === 0)) {
    return null;
  }
  return repo.linkIdentitySignals(supplierId, input);
}

export async function getSupplierNames(
  ids: string[],
  repo: SupplierRepository = new SupplierRepository(),
): Promise<Map<string, string>> {
  return repo.findNamesByIds(ids);
}

export async function countSuppliers(
  repo: SupplierRepository = new SupplierRepository(),
): Promise<number> {
  return repo.countActive();
}

export async function listActiveSupplierOptions(
  repo: SupplierRepository = new SupplierRepository(),
): Promise<Array<{ id: string; name: string }>> {
  return repo.listActiveOptions();
}

export async function adminListSuppliers(
  query: AdminListQuery,
  repo: SupplierRepository = new SupplierRepository(),
): Promise<{ items: AdminSupplierRow[]; totalCount: number }> {
  return repo.listAdmin(query);
}

export async function adminMergeSuppliers(
  sourceSupplierId: string,
  targetSupplierId: string,
  repo: SupplierRepository = new SupplierRepository(),
): Promise<
  | { ok: true; sourceName: string; targetName: string }
  | { ok: false; error: ApiError }
> {
  if (sourceSupplierId === targetSupplierId) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'لا يمكن دمج المورد مع نفسه'),
    };
  }
  const [source, target] = await Promise.all([
    repo.findById(sourceSupplierId),
    repo.findById(targetSupplierId),
  ]);
  if (!source || !target) {
    return { ok: false, error: createApiError('NOT_FOUND', 'المورد المطلوب غير موجود') };
  }
  if (source.mergedIntoId !== null || target.mergedIntoId !== null) {
    return {
      ok: false,
      error: createApiError('CONFLICT', 'أحد الموردين مدموج مسبقا ولا يمكن دمجه مرة أخرى'),
    };
  }
  const merged = await repo.mergeSuppliers(sourceSupplierId, targetSupplierId);
  if (!merged) {
    return { ok: false, error: createApiError('CONFLICT', 'تعذر إتمام دمج الموردين') };
  }
  return { ok: true, sourceName: source.name, targetName: target.name };
}
