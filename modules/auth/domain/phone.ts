import { createApiError, type ApiError } from '../../../shared/errors';

const LIBYAN_E164_REGEX = /^\+218[1-9]\d{7,8}$/;

export type NormalizePhoneResult =
  | { ok: true; phone: string }
  | { ok: false; error: ApiError };

export function normalizePhone(rawPhone: string): NormalizePhoneResult {
  const compact = rawPhone.replace(/[\s()-]+/g, '').trim();
  if (!LIBYAN_E164_REGEX.test(compact)) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'رقم الهاتف يجب أن يكون ليبيا بصيغة +218'),
    };
  }
  return { ok: true, phone: compact };
}
