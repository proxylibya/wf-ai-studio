import { NextRequest } from 'next/server';
import { logAdminAction } from '../../../../../../modules/admin/index';
import { removeBookmarksByPartIds } from '../../../../../../modules/bookmarks/index';
import { adminReprocessCatalog } from '../../../../../../modules/catalogs/index';
import { jsonErr, jsonOk } from '../../../../auth/_helpers';
import { guardAdminRoute } from '../../../_guard';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guardAdminRoute(req);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const result = await adminReprocessCatalog(id);
  if (!result.ok) return jsonErr(result.error);
  await removeBookmarksByPartIds(result.data.previousPartIds);
  await logAdminAction({
    actorId: auth.admin.id,
    action: 'reprocess_catalog',
    targetType: 'Catalog',
    targetId: id,
    detail: {
      summary: `إعادة معالجة الملف ${result.data.after.originalFilename}`,
      before: { status: result.data.before.status, supplierId: result.data.before.supplierId },
      after: { status: result.data.after.status, savedCount: result.data.savedCount },
    },
  });
  return jsonOk({ id: result.data.after.id, savedCount: result.data.savedCount });
}
