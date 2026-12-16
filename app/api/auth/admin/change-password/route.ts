import { NextRequest } from 'next/server';
import { changeAdminInitialPassword, requireAdminSession } from '../../../../../modules/auth/index';
import { handlePasswordChangePost } from '../../_helpers';

export async function POST(req: NextRequest) {
  const guard = await requireAdminSession(req.headers.get('cookie'), {
    allowPendingPasswordChange: true,
  });
  return handlePasswordChangePost(req, guard, changeAdminInitialPassword);
}
