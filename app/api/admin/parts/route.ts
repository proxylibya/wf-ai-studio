import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../modules/admin/index';
import {
  ensureManualCatalog,
  listCompletedCatalogOptions,
} from '../../../../modules/catalogs/index';
import { adminCreatePart, adminListParts } from '../../../../modules/parts/index';
import { indexCatalog } from '../../../../modules/search/index';
import { listActiveSupplierOptions } from '../../../../modules/suppliers/index';
import { AdminPartPayloadSchema, type AdminPartPayload } from '../../../../shared/contracts/index';
import { createApiError } from '../../../../shared/errors';
import { jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../../auth/_helpers';
import { guardAdminRoute, parseAdminListQuery } from '../_guard';

async function resolveTargetCatalogId(
  payload: AdminPartPayload,
  adminId: string,
): Promise<{ ok: true; catalogId: string } | { ok: false; response: Response }> {
  const requestedCatalogId = payload.catalogId?.trim() ?? '';
  const [suppliers, catalogs] = await Promise.all([
    listActiveSupplierOptions(),
    requestedCatalogId ? listCompletedCatalogOptions() : Promise.resolve(null),
  ]);
  if (!suppliers.some((s) => s.id === payload.supplierId)) {
    return { ok: false, response: jsonErr(createApiError('NOT_FOUND', 'المورد المحدد غير موجود أو مدموج')) };
  }
  if (requestedCatalogId && !catalogs?.some((c) => c.id === requestedCatalogId)) {
    return { ok: false, response: jsonErr(createApiError('NOT_FOUND', 'الكتالوج المحدد غير موجود')) };
  }
  const catalogId = requestedCatalogId || (await ensureManualCatalog(adminId)).id;
  return { ok: true, catalogId };
}

export async function GET(req: NextRequest) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const query = parseAdminListQuery(req);
  const [listResult, suppliers, catalogs] = await Promise.all([
    adminListParts(query),
    listActiveSupplierOptions(),
    listCompletedCatalogOptions(),
  ]);
  return jsonOk({
    items: listResult.items,
    totalCount: listResult.totalCount,
    page: query.page,
    pageSize: query.pageSize,
    suppliers,
    catalogs,
  });
}

export async function POST(req: NextRequest) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = AdminPartPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error.issues[0]?.message ?? 'يرجى التحقق من حقول القطعة');
  }
  const target = await resolveTargetCatalogId(parsed.data, auth.admin.id);
  if (!target.ok) return target.response;
  const result = await adminCreatePart({ ...parsed.data, catalogId: target.catalogId });
  if (!result.ok) return jsonErr(result.error);
  await indexCatalog(target.catalogId);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'create_part',
    targetType: 'Part',
    targetId: result.data.id,
    detail: {
      summary: `إضافة قطعة يدويا: ${result.data.itemName}`,
      after: { itemNumber: result.data.itemNumber, supplierId: result.data.supplierId, pricePrimary: result.data.pricePrimary },
    },
  });
  return jsonOk(result.data);
}
