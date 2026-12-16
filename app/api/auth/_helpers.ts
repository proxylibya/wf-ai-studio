import { NextRequest, NextResponse } from 'next/server';
import { ChangePasswordRequestSchema } from '../../../shared/contracts/index';
import { createApiError, type ApiError, type ApiErrorCode } from '../../../shared/errors';

const ERROR_STATUS_MAP: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  ACCOUNT_LOCKED: 423,
  ACCOUNT_BLOCKED: 403,
  PASSWORD_CHANGE_REQUIRED: 403,
  NOT_FOUND: 404,
  DUPLICATE_PHONE: 409,
  DUPLICATE_CATALOG: 409,
  QUOTA_EXCEEDED: 429,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_FILE_TYPE: 415,
  RATE_LIMITED: 429,
  OTP_INVALID: 400,
  OTP_EXPIRED: 400,
  CART_FULL: 409,
  CONFLICT: 409,
  INTERNAL_ERROR: 500,
};

export function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || '127.0.0.1';
}

export function jsonOk<T>(data: T, setCookieHeader?: string): NextResponse {
  const headers = new Headers();
  if (setCookieHeader) {
    headers.set('Set-Cookie', setCookieHeader);
  }
  return NextResponse.json({ ok: true, data }, { status: 200, headers });
}

export function jsonErr(error: ApiError): NextResponse {
  const status = ERROR_STATUS_MAP[error.code] ?? 400;
  return NextResponse.json({ ok: false, error }, { status });
}

export async function parseJsonBody(req: NextRequest): Promise<unknown | null> {
  try {
    return (await req.json()) as unknown;
  } catch {
    return null;
  }
}

export function validationErrorResponse(message: string): NextResponse {
  return jsonErr(createApiError('VALIDATION_ERROR', message));
}

export async function handlePasswordChangePost(
  req: NextRequest,
  guard: { ok: true; user: { id: string; phone: string } } | { ok: false; error: ApiError },
  changeFn: (
    userId: string,
    phone: string,
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ ok: true; message: string; setCookieHeader: string } | { ok: false; error: ApiError }>,
): Promise<NextResponse> {
  if (!guard.ok) return jsonErr(guard.error);
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = ChangePasswordRequestSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error.issues[0]?.message ?? 'يرجى التحقق من كلمة المرور');
  }
  const result = await changeFn(
    guard.user.id,
    guard.user.phone,
    parsed.data.currentPassword,
    parsed.data.newPassword,
  );
  if (!result.ok) return jsonErr(result.error);
  return jsonOk({ changed: true as const, message: result.message }, result.setCookieHeader);
}
