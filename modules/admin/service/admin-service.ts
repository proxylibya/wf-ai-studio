import { countCatalogs } from '../../catalogs/index';
import { countParts, getTotalSearches } from '../../parts/index';
import { countSuppliers } from '../../suppliers/index';
import { countUsers, getUserNamesAndPhones } from '../../users/index';
import type {
  AdminAuditLogItemDto,
  AdminDashboardStatsDto,
  AdminListQuery,
  AdminPlatformSettingsDto,
  AuditLogDetailDto,
} from '../../../shared/contracts/index';
import {
  AuditLogRepository,
  type AuditLogRecord,
  type CreateAuditLogInput,
} from '../repository/audit-repository';
import { SettingsRepository } from '../repository/settings-repository';

const defaultAuditRepo = new AuditLogRepository();
const defaultSettingsRepo = new SettingsRepository();

export async function logAdminAction(
  input: CreateAuditLogInput,
  repo: AuditLogRepository = defaultAuditRepo,
): Promise<AuditLogRecord> {
  return repo.append(input);
}

export async function getAuditLogs(
  query: AdminListQuery,
  repo: AuditLogRepository = defaultAuditRepo,
): Promise<{ items: AdminAuditLogItemDto[]; totalCount: number }> {
  const { items, totalCount } = await repo.list(query);
  const actorIds = items
    .map((item) => item.actorId)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
  const actors = await getUserNamesAndPhones(actorIds);
  return {
    totalCount,
    items: items.map((item) => ({
      id: item.id,
      actorId: item.actorId,
      actorName: item.actorId ? (actors.get(item.actorId)?.fullName ?? 'إدارة المنصة') : 'النظام',
      action: item.action,
      targetType: item.targetType,
      targetId: item.targetId,
      detail: item.detail,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}

export async function getAdminPlatformSettings(
  repo: SettingsRepository = defaultSettingsRepo,
): Promise<AdminPlatformSettingsDto> {
  return repo.readAllAdminSettings();
}

export async function updateAdminPlatformSettings(
  actorId: string,
  input: AdminPlatformSettingsDto,
  settingsRepo: SettingsRepository = defaultSettingsRepo,
  auditRepo: AuditLogRepository = defaultAuditRepo,
): Promise<AdminPlatformSettingsDto> {
  const before = await settingsRepo.readAllAdminSettings();
  const after = await settingsRepo.upsertAllowedSettings(input);
  const detail: AuditLogDetailDto = {
    summary: 'تحديث إعدادات المنصة والتواصل',
    before,
    after,
  };
  await logAdminAction(
    {
      actorId,
      action: 'update_settings',
      targetType: 'PlatformSetting',
      targetId: 'platform',
      detail,
    },
    auditRepo,
  );
  return after;
}

export async function getAdminDashboardStats(
  deps: { countContactMessages?: () => Promise<number> } = {},
): Promise<AdminDashboardStatsDto> {
  const [usersCount, catalogsCount, partsCount, searchesCount, contactMessagesCount, suppliersCount] =
    await Promise.all([
      countUsers(),
      countCatalogs(),
      countParts(),
      getTotalSearches(),
      deps.countContactMessages ? deps.countContactMessages() : Promise.resolve(0),
      countSuppliers(),
    ]);
  return {
    usersCount,
    catalogsCount,
    partsCount,
    searchesCount,
    contactMessagesCount,
    suppliersCount,
  };
}
