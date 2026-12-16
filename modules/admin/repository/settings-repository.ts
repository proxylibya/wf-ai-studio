import { inArray } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { platformSettings } from '../../../db/schema/index';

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

const OTP_KEYS = ['smsEnabled', 'signupOtpRequired', 'passwordResetOtpRequired'] as const;

export class SettingsRepository {
  private readonly memorySettings = new Map<string, string>();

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
        smsEnabled: this.memorySettings.get('smsEnabled') === 'true' || DEFAULT_OTP_SETTINGS.smsEnabled,
        signupOtpRequired:
          this.memorySettings.get('signupOtpRequired') === 'true' || DEFAULT_OTP_SETTINGS.signupOtpRequired,
        passwordResetOtpRequired:
          this.memorySettings.get('passwordResetOtpRequired') === 'true' ||
          DEFAULT_OTP_SETTINGS.passwordResetOtpRequired,
      };
    }
  }
}
