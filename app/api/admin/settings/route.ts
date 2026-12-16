import { NextRequest } from 'next/server';
import { getAdminPlatformSettings, updateAdminPlatformSettings } from '../../../../modules/admin/index';
import { AdminPlatformSettingsSchema } from '../../../../shared/contracts/index';
import { jsonOk, parseJsonBody, validationErrorResponse } from '../../auth/_helpers';
import { guardAdminRoute } from '../_guard';

export async function GET(req: NextRequest) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const settings = await getAdminPlatformSettings();
  return jsonOk(settings);
}

export async function PUT(req: NextRequest) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = AdminPlatformSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error.issues[0]?.message ?? 'يرجى التحقق من الحقول');
  }
  const updated = await updateAdminPlatformSettings(auth.admin.id, parsed.data);
  return jsonOk(updated);
}
