import { NextRequest, NextResponse } from 'next/server';
import {
  buildClearSessionCookieHeader,
  extractCookieValue,
  revokeSessionByToken,
  SESSION_COOKIE_NAMES,
} from '../../../../modules/auth/index';
import type { SessionScope } from '../../../../shared/constants';
import { parseJsonBody } from '../_helpers';

export async function POST(req: NextRequest) {
  const body = (await parseJsonBody(req)) as { scope?: string } | null;
  const scope: SessionScope = body?.scope === 'admin' ? 'admin' : 'merchant';
  const cookieHeader = req.headers.get('cookie');
  const token = extractCookieValue(cookieHeader, SESSION_COOKIE_NAMES[scope]);
  await revokeSessionByToken(token, scope);
  const headers = new Headers();
  headers.set('Set-Cookie', buildClearSessionCookieHeader(scope));
  return NextResponse.json({ ok: true, data: { signedOut: true } }, { status: 200, headers });
}
