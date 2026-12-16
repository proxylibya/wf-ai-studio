import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../../modules/admin/index';
import { adminMergeSuppliers } from '../../../../../modules/suppliers/index';
import { AdminMergeSupplierRequestSchema } from '../../../../../shared/contracts/index';
import { jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../../../auth/_helpers';
import { guardAdminRoute } from '../../_guard';

export async function POST(req: NextRequest) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = AdminMergeSupplierRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse('يرجى تحديد الموردين المطلوب دمجهما');
  const result = await adminMergeSuppliers(
    parsed.data.sourceSupplierId,
    parsed.data.targetSupplierId,
  );
  if (!result.ok) return jsonErr(result.error);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'merge_suppliers',
    targetType: 'Supplier',
    targetId: parsed.data.sourceSupplierId,
    detail: {
      summary: `دمج المورد ${result.sourceName} في ${result.targetName}`,
      before: { sourceSupplierId: parsed.data.sourceSupplierId, mergedIntoId: null },
      after: { targetSupplierId: parsed.data.targetSupplierId, targetName: result.targetName },
    },
  });
  return jsonOk({
    sourceSupplierId: parsed.data.sourceSupplierId,
    targetSupplierId: parsed.data.targetSupplierId,
  });
}
