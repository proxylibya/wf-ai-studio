import type {
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  SessionInfoResponse,
  SignInRequest,
  SignInResponse,
  SignUpRequest,
  SignUpResponse,
} from '../shared/contracts/index';
import type { ApiResponse } from '../shared/contracts/index';

export function formatLibyanPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('218')) return `+${digits}`;
  if (digits.startsWith('0')) return `+218${digits.slice(1)}`;
  return `+218${digits}`;
}

async function postAuthJson<TReq, TRes>(
  url: string,
  payload: TReq,
): Promise<ApiResponse<TRes>> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await res.json()) as ApiResponse<TRes>;
}

export function requestSignIn(
  payload: SignInRequest,
  scope: 'merchant' | 'admin' = 'merchant',
): Promise<ApiResponse<SignInResponse>> {
  const endpoint = scope === 'admin' ? '/api/auth/admin/sign-in' : '/api/auth/sign-in';
  return postAuthJson<SignInRequest, SignInResponse>(endpoint, payload);
}

export function requestSignUp(payload: SignUpRequest): Promise<ApiResponse<SignUpResponse>> {
  return postAuthJson<SignUpRequest, SignUpResponse>('/api/auth/sign-up', payload);
}

export function requestForgotPassword(
  payload: ForgotPasswordRequest,
): Promise<ApiResponse<ForgotPasswordResponse>> {
  return postAuthJson<ForgotPasswordRequest, ForgotPasswordResponse>(
    '/api/auth/forgot-password',
    payload,
  );
}

export function requestSignOut(
  scope: 'merchant' | 'admin' = 'merchant',
): Promise<ApiResponse<{ signedOut: boolean }>> {
  return postAuthJson<{ scope: 'merchant' | 'admin' }, { signedOut: boolean }>(
    '/api/auth/sign-out',
    { scope },
  );
}

export async function fetchSessionInfo(): Promise<SessionInfoResponse | null> {
  try {
    const res = await fetch('/api/auth/session', { cache: 'no-store' });
    const json = (await res.json()) as ApiResponse<SessionInfoResponse>;
    return json.ok ? json.data : null;
  } catch {
    return null;
  }
}
