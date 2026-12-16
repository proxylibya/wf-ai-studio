import type {
  ApiResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
  ProfileResponse,
  UpdateProfileRequest,
} from '../shared/contracts/index';

export async function fetchProfile(): Promise<ApiResponse<ProfileResponse>> {
  const res = await fetch('/api/profile', { cache: 'no-store' });
  return (await res.json()) as ApiResponse<ProfileResponse>;
}

export async function updateProfile(
  payload: UpdateProfileRequest,
): Promise<ApiResponse<ProfileResponse>> {
  const res = await fetch('/api/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await res.json()) as ApiResponse<ProfileResponse>;
}

export async function changeMerchantPasswordRequest(
  payload: ChangePasswordRequest,
): Promise<ApiResponse<ChangePasswordResponse>> {
  const res = await fetch('/api/profile/password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await res.json()) as ApiResponse<ChangePasswordResponse>;
}
