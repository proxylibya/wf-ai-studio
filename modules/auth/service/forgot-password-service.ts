import { getOtpSettings } from '../../admin/index';
import { getUserAccessByPhone } from '../../users/index';
import type { ForgotPasswordRequest, ForgotPasswordResponse } from '../../../shared/contracts/index';
import { createApiError, type ApiError } from '../../../shared/errors';
import { RateLimitRepository, verifyFormBotGuard } from '../domain/bot-guard';
import { hashPassword, normalizePassword } from '../domain/password';
import { normalizePhone } from '../domain/phone';
import { CredentialRepository } from '../repository/credential-repository';
import { issueOtp, verifyOtp } from './otp-service';
import { revokeAllSessions } from './session-service';

export type ForgotPasswordServiceResult =
  | { ok: true; data: ForgotPasswordResponse }
  | { ok: false; error: ApiError };

async function handleRequestOtp(phone: string): Promise<ForgotPasswordServiceResult> {
  const user = await getUserAccessByPhone(phone);
  if (!user || user.deletedAt !== null) {
    return {
      ok: true,
      data: {
        status: 'otp_sent',
        message: 'إن كان الرقم مسجلا فسيصلك رمز التحقق عبر SMS',
      },
    };
  }
  const issued = await issueOtp({ phone, purpose: 'password-reset', userId: user.id });
  if (!issued.ok) return { ok: false, error: issued.error };
  return {
    ok: true,
    data: {
      status: 'otp_sent',
      message: 'تم إرسال رمز التحقق إلى رقمك عبر SMS',
      ...(issued.devCode ? { testOtpCode: issued.devCode } : {}),
    },
  };
}

async function handleConfirmReset(
  phone: string,
  otpCode: string,
  newPassword: string,
): Promise<ForgotPasswordServiceResult> {
  const passRes = normalizePassword(newPassword, phone);
  if (!passRes.ok) return { ok: false, error: passRes.error };
  const verified = await verifyOtp({ phone, purpose: 'password-reset', code: otpCode });
  if (!verified.ok) return { ok: false, error: verified.error };
  const user = await getUserAccessByPhone(phone);
  if (!user || user.deletedAt !== null) {
    return { ok: false, error: createApiError('NOT_FOUND', 'الحساب غير موجود') };
  }
  const newHash = await hashPassword(passRes.password);
  await new CredentialRepository().updatePasswordHash(user.id, newHash);
  await revokeAllSessions(user.id);
  return {
    ok: true,
    data: {
      status: 'password_reset',
      message: 'تم تحديث كلمة المرور وإبطال الجلسات السابقة',
    },
  };
}

export async function forgotPasswordFlow(
  input: ForgotPasswordRequest,
  clientIp: string,
): Promise<ForgotPasswordServiceResult> {
  const botError = verifyFormBotGuard({ website: input.website, formStartedAt: input.formStartedAt });
  if (botError) return { ok: false, error: botError };
  const rateError = await new RateLimitRepository().consume(`forgot:${clientIp}`);
  if (rateError) return { ok: false, error: rateError };
  const phoneRes = normalizePhone(input.phone);
  if (!phoneRes.ok) return { ok: false, error: phoneRes.error };
  const otpSettings = await getOtpSettings();
  if (!otpSettings.smsEnabled || !otpSettings.passwordResetOtpRequired) {
    return {
      ok: true,
      data: {
        status: 'support_only',
        message: 'تواصل مع الدعم الفني لإعادة تعيين كلمة المرور',
      },
    };
  }
  if (input.action === 'request_otp') {
    return handleRequestOtp(phoneRes.phone);
  }
  return handleConfirmReset(phoneRes.phone, input.otpCode, input.newPassword);
}
