import { LIMITS } from '../../../shared/constants';
import { createApiError, type ApiError } from '../../../shared/errors';

export interface QuotaSummary {
  monthlyUsed: number;
  monthlyLimit: number;
  monthlyRemaining: number;
  activeUsed: number;
  activeLimit: number;
  activeRemaining: number;
}

export interface MonthRangeUtc {
  startUtc: Date;
  endUtc: Date;
}

function getTripoliDateParts(date: Date): { year: number; month: number; day: number } {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tripoli',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const formatted = fmt.format(date);
  const [y, m, d] = formatted.split('-').map((n) => Number.parseInt(n, 10));
  return {
    year: Number.isFinite(y) ? (y ?? date.getUTCFullYear()) : date.getUTCFullYear(),
    month: Number.isFinite(m) ? (m ?? date.getUTCMonth() + 1) : date.getUTCMonth() + 1,
    day: Number.isFinite(d) ? (d ?? date.getUTCDate()) : date.getUTCDate(),
  };
}

export function formatTripoliDate(date: Date): string {
  const { year, month, day } = getTripoliDateParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function resolveLibyaMonthRange(now: Date = new Date()): MonthRangeUtc {
  const { year, month } = getTripoliDateParts(now);
  // Africa/Tripoli is fixed UTC+2
  const offsetMs = 2 * 60 * 60 * 1000;
  const startUtc = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0) - offsetMs);
  const endUtc = new Date(Date.UTC(year, month, 1, 0, 0, 0) - offsetMs);
  return { startUtc, endUtc };
}

export function computeQuotaSummary(input: {
  monthlyUsed: number;
  activeUsed: number;
  monthlyOverride: number | null;
  activeOverride: number | null;
}): QuotaSummary {
  const monthlyLimit = clampOverride(input.monthlyOverride, LIMITS.MONTHLY_UPLOADS, LIMITS.ADMIN_MONTHLY_OVERRIDE);
  const activeLimit = clampOverride(input.activeOverride, LIMITS.ACTIVE_CATALOGS, LIMITS.ADMIN_ACTIVE_OVERRIDE);
  return {
    monthlyUsed: input.monthlyUsed,
    monthlyLimit,
    monthlyRemaining: Math.max(0, monthlyLimit - input.monthlyUsed),
    activeUsed: input.activeUsed,
    activeLimit,
    activeRemaining: Math.max(0, activeLimit - input.activeUsed),
  };
}

function clampOverride(override: number | null, base: number, maxAllowed: number): number {
  if (override === null || override <= 0) return base;
  return Math.min(override, maxAllowed);
}

export function evaluateQuotaDecision(summary: QuotaSummary): ApiError | null {
  if (summary.monthlyUsed >= summary.monthlyLimit) {
    return createApiError(
      'QUOTA_EXCEEDED',
      `تم بلوغ الحد الشهري للرفع (${summary.monthlyLimit} ملفات في الشهر الميلادي)`,
    );
  }
  if (summary.activeUsed >= summary.activeLimit) {
    return createApiError(
      'QUOTA_EXCEEDED',
      `تم بلوغ حد الملفات النشطة (${summary.activeLimit} ملفا)، احذف ملفات قديمة للمتابعة`,
    );
  }
  return null;
}

export { formatFileSize } from '../../../shared/format';
