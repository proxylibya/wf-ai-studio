import { inArray } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { platformSettings } from '../../../db/schema/index';
import type { AdminPlatformSettingsDto, ContactSettingsDto } from '../../../shared/contracts/index';

export interface OtpSettings {
  smsEnabled: boolean;
  signupOtpRequired: boolean;
  passwordResetOtpRequired: boolean;
}

const DEFAULT_OTP_SETTINGS: OtpSettings = {
  smsEnabled: false,
  signupOtpRequired: false,
  passwordResetOtpRequired: false,
};

export const DEFAULT_CONTACT_SETTINGS: ContactSettingsDto = {
  contactPhone: '+218 91 000 0000',
  contactWhatsapp: '+218 91 000 0000',
  contactAddress: 'طرابلس، ليبيا',
  contactHours: 'السبت – الخميس: 09:00 – 18:00',
};

const OTP_KEYS = ['smsEnabled', 'signupOtpRequired', 'passwordResetOtpRequired'] as const;
const CONTACT_KEYS = ['contactPhone', 'contactWhatsapp', 'contactAddress', 'contactHours'] as const;

declare global {
  var __wafarPlatformSettings: Map<string, string> | undefined;
}

const memorySettings = (globalThis.__wafarPlatformSettings ??= new Map<string, string>());

export class SettingsRepository {
  async readOtpSettings(): Promise<OtpSettings> {
    try {
      const db = getDb();
      const rows = await db
        .select({ key: platformSettings.key, value: platformSettings.value })
        .from(platformSettings)
        .where(inArray(platformSettings.key, [...OTP_KEYS]));
      const map = new Map(rows.map((r) => [r.key, r.value]));
      return {
        smsEnabled: map.get('smsEnabled') === 'true',
        signupOtpRequired: map.get('signupOtpRequired') === 'true',
        passwordResetOtpRequired: map.get('passwordResetOtpRequired') === 'true',
      };
    } catch {
      return {
        smsEnabled: (memorySettings.get('smsEnabled') ?? String(DEFAULT_OTP_SETTINGS.smsEnabled)) === 'true',
        signupOtpRequired:
          (memorySettings.get('signupOtpRequired') ?? String(DEFAULT_OTP_SETTINGS.signupOtpRequired)) === 'true',
        passwordResetOtpRequired:
          (memorySettings.get('passwordResetOtpRequired') ?? String(DEFAULT_OTP_SETTINGS.passwordResetOtpRequired)) ===
          'true',
      };
    }
  }

  async readContactSettings(): Promise<ContactSettingsDto> {
    try {
      const db = getDb();
      const rows = await db
        .select({ key: platformSettings.key, value: platformSettings.value })
        .from(platformSettings)
        .where(inArray(platformSettings.key, [...CONTACT_KEYS]));
      const map = new Map(rows.map((r) => [r.key, r.value]));
      return {
        contactPhone: map.get('contactPhone')?.trim() || DEFAULT_CONTACT_SETTINGS.contactPhone,
        contactWhatsapp: map.get('contactWhatsapp')?.trim() || DEFAULT_CONTACT_SETTINGS.contactWhatsapp,
        contactAddress: map.get('contactAddress')?.trim() || DEFAULT_CONTACT_SETTINGS.contactAddress,
        contactHours: map.get('contactHours')?.trim() || DEFAULT_CONTACT_SETTINGS.contactHours,
      };
    } catch {
      return {
        contactPhone: memorySettings.get('contactPhone')?.trim() || DEFAULT_CONTACT_SETTINGS.contactPhone,
        contactWhatsapp: memorySettings.get('contactWhatsapp')?.trim() || DEFAULT_CONTACT_SETTINGS.contactWhatsapp,
        contactAddress: memorySettings.get('contactAddress')?.trim() || DEFAULT_CONTACT_SETTINGS.contactAddress,
        contactHours: memorySettings.get('contactHours')?.trim() || DEFAULT_CONTACT_SETTINGS.contactHours,
      };
    }
  }

  async readAllAdminSettings(): Promise<AdminPlatformSettingsDto> {
    const [otp, contact] = await Promise.all([this.readOtpSettings(), this.readContactSettings()]);
    return { ...otp, ...contact };
  }

  async upsertAllowedSettings(input: AdminPlatformSettingsDto): Promise<AdminPlatformSettingsDto> {
    const entries: Array<[string, string]> = [
      ['smsEnabled', String(input.smsEnabled)],
      ['signupOtpRequired', String(input.signupOtpRequired)],
      ['passwordResetOtpRequired', String(input.passwordResetOtpRequired)],
      ['contactPhone', input.contactPhone.trim()],
      ['contactWhatsapp', input.contactWhatsapp.trim()],
      ['contactAddress', input.contactAddress.trim()],
      ['contactHours', input.contactHours.trim()],
    ];
    try {
      const db = getDb();
      const now = new Date();
      for (const [key, value] of entries) {
        await db
          .insert(platformSettings)
          .values({ key, value, updatedAt: now })
          .onConflictDoUpdate({
            target: platformSettings.key,
            set: { value, updatedAt: now },
          });
      }
      return this.readAllAdminSettings();
    } catch {
      for (const [key, value] of entries) {
        memorySettings.set(key, value);
      }
      return this.readAllAdminSettings();
    }
  }
}
