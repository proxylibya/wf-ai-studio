import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '../../../../../modules/auth/index';
import type { AdminSessionResponse } from '../../../../../shared/contracts/index';

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession(req.headers.get('cookie'), {
    allowPendingPasswordChange: true,
  });
  if (!guard.ok) {
    const data: AdminSessionResponse = { user: null, mustChangePassword: false };
    return NextResponse.json({ ok: true, data }, { status: 200 });
  }
  const data: AdminSessionResponse = {
    user: {
      id: guard.user.id,
      fullName: guard.user.fullName,
      phone: guard.user.phone,
      city: guard.user.city,
      shopName: guard.user.shopName,
      role: guard.user.role,
    },
    mustChangePassword: guard.mustChangePassword,
  };
  return NextResponse.json({ ok: true, data }, { status: 200 });
}
