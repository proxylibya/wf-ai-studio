import { NextRequest } from 'next/server';
import { requireMerchantSession } from '../../../modules/auth/index';
import { updateUserProfile } from '../../../modules/users/index';
import { UpdateProfileRequestSchema } from '../../../shared/contracts/index';
import { createApiError } from '../../../shared/errors';
import { jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../auth/_helpers';

export async function GET(req: NextRequest) {
  const guard = await requireMerchantSession(req.headers.get('cookie'));
  if (!guard.ok) return jsonErr(guard.error);
  return jsonOk({
    user: {
      id: guard.user.id,
      fullName: guard.user.fullName,
      phone: guard.user.phone,
      city: guard.user.city,
      shopName: guard.user.shopName,
      role: guard.user.role,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const guard = await requireMerchantSession(req.headers.get('cookie'));
  if (!guard.ok) return jsonErr(guard.error);
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = UpdateProfileRequestSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error.issues[0]?.message ?? 'يرجى التحقق من الحقول المدخلة');
  }
  const updated = await updateUserProfile(guard.user.id, {
    fullName: parsed.data.fullName,
    city: parsed.data.city,
    shopName: parsed.data.shopName ?? null,
  });
  if (!updated) {
    return jsonErr(createApiError('NOT_FOUND', 'تعذر العثور على الحساب'));
  }
  return jsonOk({
    user: {
      id: updated.id,
      fullName: updated.fullName,
      phone: updated.phone,
      city: updated.city,
      shopName: updated.shopName,
      role: updated.role,
    },
  });
}
