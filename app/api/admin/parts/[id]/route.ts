import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../../modules/admin/index';
import { adminUpdatePart } from '../../../../../modules/parts/index';
import { AdminPartPayloadSchema } from '../../../../../shared/contracts/index';
import { jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../../../auth/_helpers';
import { guardAdminRoute } from '../../_guard';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = AdminPartPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error.issues[0]?.message ?? 'يرجى التحقق من حقول القطعة');
  }
  const result = await adminUpdatePart(id, parsed.data);
  if (!result.ok) return jsonErr(result.error);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'update_part',
    targetType: 'Part',
    targetId: id,
    detail: {
      summary: `تعديل القطعة ${result.data.after.itemName}`,
      before: {
        itemName: result.data.before.itemName,
        pricePrimary: result.data.before.pricePrimary,
        family: result.data.before.family,
      },
      after: {
        itemName: result.data.after.itemName,
        pricePrimary: result.data.after.pricePrimary,
        family: result.data.after.family,
      },
    },
  });
  return jsonOk(result.data.after);
}
