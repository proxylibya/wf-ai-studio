import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../../modules/admin/index';
import { adminUpdatePart } from '../../../../../modules/parts/index';
import { indexCatalog } from '../../../../../modules/search/index';
import { listActiveSupplierOptions } from '../../../../../modules/suppliers/index';
import { AdminPartPayloadSchema, type AdminPartPayload } from '../../../../../shared/contracts/index';
import { createApiError } from '../../../../../shared/errors';
import { jsonErr, jsonOk } from '../../../auth/_helpers';
import { guardAdminPatchWithId } from '../../_guard';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guardAdminPatchWithId(req, params, AdminPartPayloadSchema, 'يرجى التحقق من حقول القطعة');
  if (!auth.ok) return auth.response;
  const { id, data } = auth;
  const suppliers = await listActiveSupplierOptions();
  if (!suppliers.some((s) => s.id === data.supplierId)) {
    return jsonErr(createApiError('NOT_FOUND', 'المورد المحدد غير موجود أو مدموج'));
  }
  const patchWithoutCatalog: AdminPartPayload = { ...data };
  delete patchWithoutCatalog.catalogId;
  const result = await adminUpdatePart(id, patchWithoutCatalog);
  if (!result.ok) return jsonErr(result.error);
  await indexCatalog(result.data.after.catalogId);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'update_part',
    targetType: 'Part',
    targetId: id,
    detail: {
      summary: `تعديل القطعة ${result.data.after.itemName}`,
      before: { itemName: result.data.before.itemName, pricePrimary: result.data.before.pricePrimary, family: result.data.before.family },
      after: { itemName: result.data.after.itemName, pricePrimary: result.data.after.pricePrimary, family: result.data.after.family },
    },
  });
  return jsonOk(result.data.after);
}
