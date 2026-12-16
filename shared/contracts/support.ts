import { z } from 'zod';

export const ContactSettingsSchema = z.object({
  contactPhone: z.string().min(1),
  contactWhatsapp: z.string().min(1),
  contactAddress: z.string().min(1),
  contactHours: z.string().min(1),
});
export type ContactSettingsDto = z.infer<typeof ContactSettingsSchema>;

export const SubmitContactRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(32),
  body: z.string().trim().min(5).max(2000),
  website: z.string().max(200).optional(),
  formStartedAt: z.number().finite(),
});
export type SubmitContactRequest = z.infer<typeof SubmitContactRequestSchema>;

export const SubmitContactResponseSchema = z.object({
  id: z.string().uuid(),
  message: z.string().min(1),
});
export type SubmitContactResponse = z.infer<typeof SubmitContactResponseSchema>;
