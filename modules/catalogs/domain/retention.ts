import { LIMITS } from '../../../shared/constants';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MANUAL_HASH = 'manual-admin-catalog';

export function computeRetentionCutoff(
  now: Date = new Date(),
  retentionDays: number = LIMITS.RETENTION_DAYS,
): Date {
  return new Date(now.getTime() - retentionDays * MS_PER_DAY);
}

export function isCatalogExpired(
  uploadedAt: Date,
  cutoff: Date,
  fileHash: string,
  deletedAt: Date | null,
): boolean {
  if (deletedAt !== null) return false;
  if (fileHash === MANUAL_HASH) return false;
  return uploadedAt.getTime() < cutoff.getTime();
}
