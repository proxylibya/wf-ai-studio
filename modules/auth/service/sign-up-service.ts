import { getOtpSettings } from '../../admin/index';
import { createUser, getUserAccessByPhone } from '../../users/index';
import type { SignUpRequest, SignUpResponse } from '../../../shared/contracts/index';
import { createApiError, type ApiError } from '../../../shared/errors';
import { RateLimitRepository, verifyFormBotGuard } from '../domain/bot-guard';
import { normalizePassword } from '../domain/password';
import { normalizePhone } from '../domain/phone';
import { createCredential } from './credential-service';
import { issueOtp, verifyOtp } from './otp-service';
import { issueSession } from './session-service';

export type SignUpServiceResult =
  | { ok: true; data: SignUpResponse; setCookieHeader?: string }
  | { ok: false; error: ApiError };

export interface SignUpDeps {
  rateLimiter?: RateLimitRepository;
  getOtpSettingsFn?: typeof getOtpSettings;
  getUserByPhoneFn?: typeof getUserAccessByPhone;
  createUserFn?: typeof createUser;
  createCredentialFn?: typeof createCredential;
  issueOtpFn?: typeof issueOtp;
  verifyOtpFn?: typeof verifyOtp;
  issueSessionFn?: typeof issueSession;
}

function buildDefaultDeps(deps: SignUpDeps) {
  return {
    rateLimiter: deps.rateLimiter ?? new RateLimitRepository(),
    getOtpSettingsFn: deps.getOtpSettingsFn ?? getOtpSettings,
    getUserByPhoneFn: deps.getUserByPhoneFn ?? getUserAccessByPhone,
    createUserFn: deps.createUserFn ?? createUser,
    createCredentialFn: deps.createCredentialFn ?? createCredential,
    issueOtpFn: deps.issueOtpFn ?? issueOtp,
    verifyOtpFn: deps.verifyOtpFn ?? verifyOtp,
    issueSessionFn: deps.issueSessionFn ?? issueSession,
  };
}

async function handleSignUpOtpStep(
  phone: string,
  otpCode: string | undefined,
  d: ReturnType<typeof buildDefaultDeps>,
): Promise<{ proceed: true; verifiedAt: Date } | { proceed: false; result: SignUpServiceResult }> {
  if (!otpCode) {
    const issued = await d.issueOtpFn({ phone, purpose: 'signup' });
    if (!issued.ok) return { proceed: false, result: { ok: false, error: issued.error } };
    return {
      proceed: false,
      result: {
        ok: true,
        data: {
          step: 'otp_required',
          message: 'تم إرسال رمز التحقق إلى رقمك عبر SMS',
          ...(issued.devCode ? { testOtpCode: issued.devCode } : {}),
        },
      },
    };
  }
  const verified = await d.verifyOtpFn({ phone, purpose: 'signup', code: otpCode });
  if (!verified.ok) return { proceed: false, result: { ok: false, error: verified.error } };
  return { proceed: true, verifiedAt: new Date() };
}

async function validateAndCheckDuplicate(
  input: SignUpRequest,
  clientIp: string,
  d: ReturnType<typeof buildDefaultDeps>,
) {
  const botError = verifyFormBotGuard({ website: input.website, formStartedAt: input.formStartedAt });
  if (botError) return { ok: false as const, error: botError };
  const rateError = await d.rateLimiter.consume(`signup:${clientIp}`);
  if (rateError) return { ok: false as const, error: rateError };

  const phoneRes = normalizePhone(input.phone);
  if (!phoneRes.ok) return { ok: false as const, error: phoneRes.error };
  const passRes = normalizePassword(input.password, phoneRes.phone);
  if (!passRes.ok) return { ok: false as const, error: passRes.error };
  if (await d.getUserByPhoneFn(phoneRes.phone)) {
    return { ok: false as const, error: createApiError('DUPLICATE_PHONE', 'رقم الهاتف مسجل مسبقا') };
  }
  return { ok: true as const, phone: phoneRes.phone, password: passRes.password };
}

export async function signUpMerchant(
  input: SignUpRequest,
  clientIp: string,
  deps: SignUpDeps = {},
): Promise<SignUpServiceResult> {
  const d = buildDefaultDeps(deps);
  const validated = await validateAndCheckDuplicate(input, clientIp, d);
  if (!validated.ok) return { ok: false, error: validated.error };

  const otpSettings = await d.getOtpSettingsFn();
  let phoneVerifiedAt: Date | null = null;
  if (otpSettings.smsEnabled && otpSettings.signupOtpRequired) {
    const step = await handleSignUpOtpStep(validated.phone, input.otpCode, d);
    if (!step.proceed) return step.result;
    phoneVerifiedAt = step.verifiedAt;
  }

  const user = await d.createUserFn({
    fullName: input.fullName,
    phone: validated.phone,
    city: input.city,
    role: 'merchant',
    ...(input.shopName ? { shopName: input.shopName } : {}),
  });
  await d.createCredentialFn({ userId: user.id, password: validated.password, mustChangePassword: false, phoneVerifiedAt });
  const session = await d.issueSessionFn(user.id, 'merchant');
  return {
    ok: true,
    data: {
      step: 'authenticated',
      user: { id: user.id, fullName: user.fullName, phone: user.phone, city: user.city, shopName: user.shopName, role: user.role },
    },
    setCookieHeader: session.setCookieHeader,
  };
}
