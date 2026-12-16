import crypto from 'node:crypto';
import type { OtpPurpose } from '../../../shared/constants';
import { getEnv } from '../../../shared/env';
import { createApiError, type ApiError } from '../../../shared/errors';
import { OtpRepository } from '../repository/otp-repository';

const OTP_TTL_MS = 10 * 60_000;
const OTP_MAX_ATTEMPTS = 5;
const defaultRepo = new OtpRepository();

function hashOtpCode(code: string): string {
  const secret = getEnv().AUTH_SECRET;
  return crypto.createHmac('sha256', secret).update(code).digest('hex');
}

function generateSixDigitCode(): string {
  return String(crypto.randomInt(100_000, 1_000_000));
}

export async function issueOtp(
  input: { phone: string; purpose: OtpPurpose; userId?: string | null | undefined },
  repo: OtpRepository = defaultRepo,
): Promise<{ ok: true; expiresAt: Date; devCode?: string } | { ok: false; error: ApiError }> {
  const env = getEnv();
  const code = generateSixDigitCode();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);
  await repo.insert({
    phone: input.phone,
    userId: input.userId,
    purpose: input.purpose,
    codeHash: hashOtpCode(code),
    expiresAt,
  });
  if (env.SMS_PROVIDER === 'fake') {
    return { ok: true, expiresAt, devCode: code };
  }
  return { ok: true, expiresAt };
}

export async function verifyOtp(
  input: { phone: string; purpose: OtpPurpose; code: string },
  repo: OtpRepository = defaultRepo,
): Promise<{ ok: true } | { ok: false; error: ApiError }> {
  const rec = await repo.findLatestActive(input.phone, input.purpose);
  if (!rec) {
    return { ok: false, error: createApiError('OTP_INVALID', 'رمز التحقق غير صحيح') };
  }
  if (rec.expiresAt.getTime() <= Date.now()) {
    return { ok: false, error: createApiError('OTP_EXPIRED', 'انتهت صلاحية رمز التحقق') };
  }
  if (rec.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, error: createApiError('RATE_LIMITED', 'تم تجاوز محاولات رمز التحقق') };
  }
  const incomingHash = hashOtpCode(input.code.trim());
  if (incomingHash !== rec.codeHash) {
    await repo.incrementAttempts(rec.id);
    return { ok: false, error: createApiError('OTP_INVALID', 'رمز التحقق غير صحيح') };
  }
  await repo.consume(rec.id);
  return { ok: true };
}
