import { z } from 'zod';

export const API_ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'ACCOUNT_LOCKED',
  'ACCOUNT_BLOCKED',
  'PASSWORD_CHANGE_REQUIRED',
  'NOT_FOUND',
  'DUPLICATE_PHONE',
  'DUPLICATE_CATALOG',
  'QUOTA_EXCEEDED',
  'FILE_TOO_LARGE',
  'UNSUPPORTED_FILE_TYPE',
  'RATE_LIMITED',
  'OTP_INVALID',
  'OTP_EXPIRED',
  'CART_FULL',
  'CONFLICT',
  'INTERNAL_ERROR',
] as const;

export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorSchema = z.object({
  code: ApiErrorCodeSchema,
  message: z.string().min(1),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export function createApiError(code: ApiErrorCode, message: string): ApiError {
  return { code, message };
}
