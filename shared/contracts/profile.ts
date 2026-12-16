import { z } from 'zod';
import { LIBYAN_CITIES } from '../constants';
import { AuthUserSummarySchema, type AuthUserSummary } from './auth';

export type ProfileUserDto = AuthUserSummary;

const ProfileResponseSchema = z.object({
  user: AuthUserSummarySchema,
});
export type ProfileResponse = z.infer<typeof ProfileResponseSchema>;

export const UpdateProfileRequestSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم الكامل يجب أن لا يقل عن حرفين').max(120),
  city: z.enum(LIBYAN_CITIES, { message: 'يرجى اختيار مدينة ليبية صالحة' }),
  shopName: z.string().trim().max(120).nullable().optional(),
});
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const ChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1, 'كلمة المرور الحالية مطلوبة'),
  newPassword: z.string().min(8, 'كلمة المرور الجديدة يجب أن لا تقل عن 8 أحرف').max(128),
});
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;

const ChangePasswordResponseSchema = z.object({
  changed: z.literal(true),
  message: z.string(),
});
export type ChangePasswordResponse = z.infer<typeof ChangePasswordResponseSchema>;
