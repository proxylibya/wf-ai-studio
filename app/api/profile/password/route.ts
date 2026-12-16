import { NextRequest } from 'next/server';
import { changeMerchantPassword, requireMerchantSession } from '../../../../modules/auth/index';
import { handlePasswordChangePost } from '../../auth/_helpers';

export async function POST(req: NextRequest) {
  const guard = await requireMerchantSession(req.headers.get('cookie'));
  return handlePasswordChangePost(req, guard, changeMerchantPassword);
}
