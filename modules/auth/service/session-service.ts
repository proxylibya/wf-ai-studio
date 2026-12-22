import crypto from 'node:crypto';
import type { SessionScope } from '../../../shared/constants';
import { getEnv } from '../../../shared/env';
import { SessionRepository, type SessionRecord } from '../repository/session-repository';

export const SESSION_COOKIE_NAMES: Record<SessionScope, string> = {
  merchant: 'wafar_merchant_session',
  admin: 'wafar_admin_session',
};

const MERCHANT_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const ADMIN_SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;
const defaultRepo = new SessionRepository();

function getSessionMaxAge(scope: SessionScope): number {
  return scope === 'admin' ? ADMIN_SESSION_MAX_AGE_SECONDS : MERCHANT_SESSION_MAX_AGE_SECONDS;
}

function signSessionId(sessionId: string): string {
  const secret = getEnv().AUTH_SECRET;
  const sig = crypto.createHmac('sha256', secret).update(sessionId).digest('base64url');
  return `${sessionId}.${sig}`;
}

function verifySignedToken(token: string): string | null {
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const sessionId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!sessionId || !sig) return null;
  const secret = getEnv().AUTH_SECRET;
  const expected = crypto.createHmac('sha256', secret).update(sessionId).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return sessionId;
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    if (part.slice(0, eqIdx).trim() === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

function buildCookieSecurityAttrs(): string {
  const env = getEnv();
  if (env.NODE_ENV === 'production' || env.APP_URL.startsWith('https://')) {
    return '; Secure; SameSite=None; Partitioned';
  }
  return '; SameSite=Lax';
}

export function buildSessionSetCookieHeader(
  scope: SessionScope,
  token: string,
  maxAgeSeconds: number = getSessionMaxAge(scope),
): string {
  const name = SESSION_COOKIE_NAMES[scope];
  return `${name}=${encodeURIComponent(token)}; Path=/; HttpOnly${buildCookieSecurityAttrs()}; Max-Age=${maxAgeSeconds}`;
}

export function buildClearSessionCookieHeader(scope: SessionScope): string {
  const name = SESSION_COOKIE_NAMES[scope];
  return `${name}=; Path=/; HttpOnly${buildCookieSecurityAttrs()}; Max-Age=0`;
}

export async function issueSession(
  userId: string,
  scope: SessionScope,
  repo: SessionRepository = defaultRepo,
): Promise<{ session: SessionRecord; token: string; setCookieHeader: string }> {
  const maxAgeSeconds = getSessionMaxAge(scope);
  const expiresAt = new Date(Date.now() + maxAgeSeconds * 1000);
  const session = await repo.insert(userId, scope, expiresAt);
  const token = signSessionId(session.id);
  const setCookieHeader = buildSessionSetCookieHeader(scope, token, maxAgeSeconds);
  return { session, token, setCookieHeader };
}

export async function getSessionByToken(
  token: string | null,
  scope: SessionScope,
  repo: SessionRepository = defaultRepo,
): Promise<SessionRecord | null> {
  if (!token) return null;
  const sessionId = verifySignedToken(token);
  if (!sessionId) return null;
  return repo.findActiveByIdAndScope(sessionId, scope);
}

export async function revokeSessionByToken(
  token: string | null,
  _scope: SessionScope,
  repo: SessionRepository = defaultRepo,
): Promise<void> {
  if (!token) return;
  const sessionId = verifySignedToken(token);
  if (!sessionId) return;
  await repo.revokeById(sessionId);
}

export async function revokeAllSessions(
  userId: string,
  repo: SessionRepository = defaultRepo,
): Promise<void> {
  await repo.revokeAllByUserId(userId);
}
