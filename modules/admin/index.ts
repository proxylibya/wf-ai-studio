import { getDb } from '../../db/client';
import { platformSettings } from '../../db/schema/index';
import { SettingsRepository, type OtpSettings } from './repository/settings-repository';

export type { OtpSettings };

const defaultRepo = new SettingsRepository();

export async function getOtpSettings(
  repo: SettingsRepository = defaultRepo,
): Promise<OtpSettings> {
  return repo.readOtpSettings();
}

export async function seedDefaultPlatformSettings(): Promise<void> {
  const db = getDb();
  const defaults = [
    { key: 'smsEnabled', value: 'false' },
    { key: 'signupOtpRequired', value: 'false' },
    { key: 'passwordResetOtpRequired', value: 'false' },
  ];
  for (const row of defaults) {
    await db
      .insert(platformSettings)
      .values(row)
      .onConflictDoNothing({ target: platformSettings.key });
  }
}
