import { getDb } from '../../db/client';
import { platformSettings } from '../../db/schema/index';
import type { ContactSettingsDto } from '../../shared/contracts/index';
import {
  DEFAULT_CONTACT_SETTINGS,
  SettingsRepository,
  type OtpSettings,
} from './repository/settings-repository';

export type { OtpSettings };
export type { AuditLogRecord, CreateAuditLogInput } from './repository/audit-repository';
export {
  getAdminDashboardStats,
  getAdminPlatformSettings,
  getAuditLogs,
  logAdminAction,
  updateAdminPlatformSettings,
} from './service/admin-service';

const defaultRepo = new SettingsRepository();

export async function getOtpSettings(
  repo: SettingsRepository = defaultRepo,
): Promise<OtpSettings> {
  return repo.readOtpSettings();
}

export async function getContactSettings(
  repo: SettingsRepository = defaultRepo,
): Promise<ContactSettingsDto> {
  return repo.readContactSettings();
}

export async function seedDefaultPlatformSettings(): Promise<void> {
  const db = getDb();
  const defaults = [
    { key: 'smsEnabled', value: 'false' },
    { key: 'signupOtpRequired', value: 'false' },
    { key: 'passwordResetOtpRequired', value: 'false' },
    { key: 'contactPhone', value: DEFAULT_CONTACT_SETTINGS.contactPhone },
    { key: 'contactWhatsapp', value: DEFAULT_CONTACT_SETTINGS.contactWhatsapp },
    { key: 'contactAddress', value: DEFAULT_CONTACT_SETTINGS.contactAddress },
    { key: 'contactHours', value: DEFAULT_CONTACT_SETTINGS.contactHours },
  ];
  for (const row of defaults) {
    await db
      .insert(platformSettings)
      .values(row)
      .onConflictDoNothing({ target: platformSettings.key });
  }
}
