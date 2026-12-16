import crypto from 'node:crypto';
import { createApiError, type ApiError } from '../../../shared/errors';

export const COMMON_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password123',
  'qwerty123',
  '11111111',
  '00000000',
  'abc12345',
]);

export type NormalizePasswordResult =
  | { ok: true; password: string }
  | { ok: false; error: ApiError };

export function normalizePassword(password: string, phone: string): NormalizePasswordResult {
  const trimmed = password.trim();
  if (trimmed.length < 8) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'كلمة المرور يجب أن لا تقل عن 8 أحرف'),
    };
  }
  if (COMMON_PASSWORDS.has(trimmed.toLowerCase())) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'كلمة المرور شائعة وضعيفة، اختر كلمة أقوى'),
    };
  }
  if (trimmed === phone) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'لا يمكن استخدام رقم الهاتف ككلمة مرور'),
    };
  }
  return { ok: true, password: trimmed };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  const salt = parts[0];
  const expectedHex = parts[1];
  if (!salt || !expectedHex) return false;
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}
