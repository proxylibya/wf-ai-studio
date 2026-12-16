import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../modules/admin/index';
import {
  ensureManualCatalog,
  listCompletedCatalogOptions,
} from '../../../../modules/catalogs/index';
import { adminCreatePart, adminListParts } from '../../../../modules/parts/index';
import { listActiveSupplierOptions } from '../../../../modules/suppliers/index';
import { AdminPartPayloadSchema } from '../../../../shared/contracts/index';
import { jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../../auth/_helpers';
import { guardAdminRoute, parseAdminListQuery } from '../_guard';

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
  const manualCatalog = parsed.data.catalogId?.trim()
    ? null
    : await ensureManualCatalog(auth.admin.id);
  const catalogId = parsed.data.catalogId?.trim() || manualCatalog?.id || '';
  const result = await adminCreatePart({ ...parsed.data, catalogId });
  if (!result.ok) return jsonErr(result.error);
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
