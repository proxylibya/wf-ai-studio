import { z } from 'zod';
import { USER_ROLES } from '../constants';

export const AuthUserSummarySchema = z.object({
  id: z.string(),
  fullName: z.string(),
  phone: z.string(),
  city: z.string(),
  shopName: z.string().nullable(),
  role: z.enum(USER_ROLES),
});

export type AuthUserSummary = z.infer<typeof AuthUserSummarySchema>;

export const OtpSettingsSchema = z.object({
  smsEnabled: z.boolean(),
  signupOtpRequired: z.boolean(),
  passwordResetOtpRequired: z.boolean(),
});

export const SignUpRequestSchema = z.object({
  fullName: z.string().min(2),
  phone: z.string().min(8),
  password: z.string().min(8),
  city: z.string().min(1),
  shopName: z.string().nullable().optional(),
  otpCode: z.string().optional(),
  website: z.string().optional(),
  formStartedAt: z.number(),
});

export type SignUpRequest = z.infer<typeof SignUpRequestSchema>;

export const SignUpResponseSchema = z.discriminatedUnion('step', [
  z.object({
    step: z.literal('otp_required'),
    message: z.string(),
    testOtpCode: z.string().optional(),
  }),
  z.object({
    step: z.literal('authenticated'),
    user: AuthUserSummarySchema,
  }),
]);

export type SignUpResponse = z.infer<typeof SignUpResponseSchema>;

export const SignInRequestSchema = z.object({
  phone: z.string().min(8),
  password: z.string().min(1),
  website: z.string().optional(),
  formStartedAt: z.number(),
});

export type SignInRequest = z.infer<typeof SignInRequestSchema>;

export const SignInResponseSchema = z.object({
  user: AuthUserSummarySchema,
  mustChangePassword: z.boolean().optional(),
});

export type SignInResponse = z.infer<typeof SignInResponseSchema>;

export const ForgotPasswordRequestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('request_otp'),
    phone: z.string().min(8),
    website: z.string().optional(),
    formStartedAt: z.number(),
  }),
  z.object({
    action: z.literal('confirm_reset'),
    phone: z.string().min(8),
    otpCode: z.string().min(4),
    newPassword: z.string().min(8),
    website: z.string().optional(),
    formStartedAt: z.number(),
  }),
]);

export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const ForgotPasswordResponseSchema = z.object({
  status: z.enum(['support_only', 'otp_sent', 'password_reset']),
  message: z.string(),
  testOtpCode: z.string().optional(),
});

export type ForgotPasswordResponse = z.infer<typeof ForgotPasswordResponseSchema>;

export const SessionInfoResponseSchema = z.object({
  user: AuthUserSummarySchema.nullable(),
  otpSettings: OtpSettingsSchema,
});

export type SessionInfoResponse = z.infer<typeof SessionInfoResponseSchema>;
