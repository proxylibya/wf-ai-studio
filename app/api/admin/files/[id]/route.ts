import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../../modules/admin/index';
import { removeBookmarksByCatalog } from '../../../../../modules/bookmarks/index';
import { adminDeleteCatalog } from '../../../../../modules/catalogs/index';
import { jsonErr, jsonOk } from '../../../auth/_helpers';
import { guardAdminRoute } from '../../_guard';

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
