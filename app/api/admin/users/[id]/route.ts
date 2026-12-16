import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../../modules/admin/index';
import { revokeAllSessions } from '../../../../../modules/auth/index';
import { removeBookmarksByUser } from '../../../../../modules/bookmarks/index';
import {
  adminGetUserById,
  adminUpdateUser,
  setQuotaOverride,
  setUserStatus,
  softDeleteUser,
  type AdminUserRecord,
} from '../../../../../modules/users/index';
import {
  AdminUpdateUserRequestSchema,
  type AdminUpdateUserRequest,
} from '../../../../../shared/contracts/index';
import { createApiError } from '../../../../../shared/errors';
import { jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../../../auth/_helpers';
import { guardAdminRoute, toAdminUserDto } from '../../_guard';

async function applyUserChanges(id: string, before: AdminUserRecord, patch: AdminUpdateUserRequest) {
  if (patch.fullName !== undefined || patch.city !== undefined || patch.shopName !== undefined) {
    await adminUpdateUser(id, {
      ...(patch.fullName !== undefined ? { fullName: patch.fullName } : {}),
      ...(patch.city !== undefined ? { city: patch.city } : {}),
      ...(patch.shopName !== undefined ? { shopName: patch.shopName } : {}),
    });
  }
  if (patch.status !== undefined && patch.status !== before.status) {
    await setUserStatus(id, patch.status);
    if (patch.status === 'blocked') await revokeAllSessions(id);
  }
  if (patch.monthlyQuotaOverride !== undefined || patch.activeQuotaOverride !== undefined) {
    await setQuotaOverride(
      id,
      patch.monthlyQuotaOverride !== undefined ? patch.monthlyQuotaOverride : before.monthlyQuotaOverride,
      patch.activeQuotaOverride !== undefined ? patch.activeQuotaOverride : before.activeQuotaOverride,
    );
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = AdminUpdateUserRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error.issues[0]?.message ?? 'يرجى التحقق من الحقول');
  const before = await adminGetUserById(id);
  if (!before || before.deletedAt) return jsonErr(createApiError('NOT_FOUND', 'المستخدم غير موجود'));
  if (id === auth.admin.id && parsed.data.status === 'blocked') {
    return jsonErr(createApiError('CONFLICT', 'لا يمكنك حظر حساب الإدارة النشط حاليًا'));
  }
  await applyUserChanges(id, before, parsed.data);
  const after = (await adminGetUserById(id)) ?? before;
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'update_user',
    targetType: 'User',
    targetId: id,
    detail: {
      summary: `تحديث المستخدم ${after.fullName}`,
      before: { status: before.status, monthlyQuotaOverride: before.monthlyQuotaOverride, activeQuotaOverride: before.activeQuotaOverride },
      after: { status: after.status, monthlyQuotaOverride: after.monthlyQuotaOverride, activeQuotaOverride: after.activeQuotaOverride },
    },
  });
  return jsonOk(toAdminUserDto(after));
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (id === auth.admin.id) {
    return jsonErr(createApiError('CONFLICT', 'لا يمكنك حذف حساب الإدارة النشط حاليًا'));
  }
  const before = await adminGetUserById(id);
  if (!before || before.deletedAt) return jsonErr(createApiError('NOT_FOUND', 'المستخدم غير موجود'));
  const deleted = await softDeleteUser(id);
  if (!deleted) return jsonErr(createApiError('NOT_FOUND', 'المستخدم غير موجود'));
  await Promise.all([revokeAllSessions(id), removeBookmarksByUser(id)]);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'soft_delete_user',
    targetType: 'User',
    targetId: id,
    detail: {
      summary: `حذف منطقي للمستخدم ${before.fullName}`,
      before: { deletedAt: null },
      after: { deletedAt: deleted.deletedAt?.toISOString() ?? null },
    },
  });
  return jsonOk(toAdminUserDto(deleted));
}
