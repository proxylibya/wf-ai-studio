import { NextRequest, NextResponse } from 'next/server';
import { getOtpSettings } from '../../../../modules/admin/index';
import { getSessionFromCookieHeader } from '../../../../modules/auth/index';
import { getUserAccessById } from '../../../../modules/users/index';
import type { SessionInfoResponse } from '../../../../shared/contracts/index';

export async function GET(req: NextRequest) {
  const cookieHeader = req.headers.get('cookie');
  const [session, otpSettings] = await Promise.all([
    getSessionFromCookieHeader(cookieHeader, 'merchant'),
    getOtpSettings(),
  ]);

  let userSummary: SessionInfoResponse['user'] = null;
  if (session) {
    const user = await getUserAccessById(session.userId);
    if (user && user.deletedAt === null && user.status === 'active' && user.role === 'merchant') {
      userSummary = {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        city: user.city,
        shopName: user.shopName,
        role: user.role,
      };
    }
  }

  const data: SessionInfoResponse = { user: userSummary, otpSettings };
  return NextResponse.json({ ok: true, data }, { status: 200 });
}
