import { NextRequest } from 'next/server';
import { requireMerchantSession } from '../../../../modules/auth/index';
import { removeBookmark } from '../../../../modules/bookmarks/index';
import { BookmarkPartParamsSchema } from '../../../../shared/contracts/index';
import { jsonErr, jsonOk, validationErrorResponse } from '../../auth/_helpers';

export const runtime = 'nodejs';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ partId: string }> },
) {
  const auth = await requireMerchantSession(req.headers.get('cookie'));
  if (!auth.ok) return jsonErr(auth.error);

  const rawParams = await context.params;
  const parsed = BookmarkPartParamsSchema.safeParse(rawParams);
  if (!parsed.success) {
    return validationErrorResponse('معرف القطعة غير صالح');
  }

  const result = await removeBookmark(auth.user.id, parsed.data.partId);
  return jsonOk(result);
}
