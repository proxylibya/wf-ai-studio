import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../../modules/admin/index';
import { removeBookmarksByCatalog } from '../../../../../modules/bookmarks/index';
import { adminDeleteCatalog, adminUpdateCatalogMetadata } from '../../../../../modules/catalogs/index';
import { AdminUpdateCatalogMetadataRequestSchema } from '../../../../../shared/contracts/index';
import { createApiError } from '../../../../../shared/errors';
import { jsonErr, jsonOk } from '../../../auth/_helpers';
import { guardAdminRoute } from '../../_guard';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const rawBody: unknown = await req.json().catch(() => null);
  const parsed = AdminUpdateCatalogMetadataRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonErr(createApiError('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'بيانات غير صالحة'));
  }
  const result = await adminUpdateCatalogMetadata(id, parsed.data);
  if (!result.ok) return jsonErr(result.error);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'update_catalog_metadata',
    targetType: 'Catalog',
    targetId: id,
    detail: {
      summary: `تعديل مورد وتاريخ الملف ${result.data.after.originalFilename}`,
      before: {
        supplierId: result.data.before.supplierId,
        issuedAt: result.data.before.issuedAt?.toISOString().slice(0, 10) ?? null,
      },
      after: {
        supplierId: result.data.after.supplierId,
        supplierName: result.data.supplierName,
        issuedAt: result.data.after.issuedAt?.toISOString().slice(0, 10) ?? null,
      },
    },
  });
  return jsonOk({
    id: result.data.after.id,
    supplierName: result.data.supplierName,
    issuedAt: result.data.after.issuedAt?.toISOString().slice(0, 10) ?? null,
    firstPageMetadataIncomplete: result.data.after.firstPageMetadataIncomplete,
  });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const result = await adminDeleteCatalog(id);
  if (!result.ok) return jsonErr(result.error);
  await removeBookmarksByCatalog(id);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'delete_catalog',
    targetType: 'Catalog',
    targetId: id,
    detail: {
      summary: `حذف الملف ${result.data.originalFilename}`,
      before: { deletedAt: null, status: result.data.status },
      after: { deletedAt: result.data.deletedAt?.toISOString() ?? null },
    },
  });
  return jsonOk({ id: result.data.id });
}
