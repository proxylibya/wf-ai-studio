import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  CATALOG_STATUSES,
  LIBYAN_CITIES,
  LIMITS,
  OTP_PURPOSES,
  PAGE_SIZE_OPTIONS,
  PART_FAMILIES,
  PRICE_RANK,
  SESSION_SCOPES,
  TASK_STATUSES,
  USER_ROLES,
  USER_STATUSES,
  type CatalogStatus,
  type OtpPurpose,
  type PageSizeOption,
  type PartFamilyKey,
  type SessionScope,
  type TaskStatus,
  type UserRole,
  type UserStatus,
} from '@/shared/constants';
import { createApiResponseSchema, type ApiResponse } from '@/shared/contracts';
import { getEnv } from '@/shared/env';
import { API_ERROR_CODES, ApiErrorCodeSchema, createApiError } from '@/shared/errors';
import { createLogger } from '@/shared/logger';

describe('shared S00 primitives', () => {
  it('exposes exact LIMITS and enum values from 02-glossary', () => {
    expect(LIMITS.MAX_FILE_BYTES).toBe(104_857_600);
    expect(LIMITS.MONTHLY_UPLOADS).toBe(50);
    expect(LIMITS.ACTIVE_CATALOGS).toBe(300);
    expect(LIMITS.CART_MAX).toBe(99);
    expect(LIMITS.RETENTION_DAYS).toBe(90);

    const pageSize: PageSizeOption = PAGE_SIZE_OPTIONS[0];
    const role: UserRole = USER_ROLES[0];
    const status: UserStatus = USER_STATUSES[0];
    const catStatus: CatalogStatus = CATALOG_STATUSES[0];
    const taskStatus: TaskStatus = TASK_STATUSES[0];
    const otpPurpose: OtpPurpose = OTP_PURPOSES[0];
    const sessionScope: SessionScope = SESSION_SCOPES[0];
    const familyKey: PartFamilyKey = PART_FAMILIES[0].key;

    expect([
      pageSize,
      role,
      status,
      catStatus,
      taskStatus,
      otpPurpose,
      sessionScope,
      familyKey,
    ]).toEqual([20, 'merchant', 'active', 'uploaded', 'pending', 'signup', 'merchant', 'brakes']);
    expect(PRICE_RANK).toEqual(['نقدي', 'قطعة']);
    expect(LIBYAN_CITIES).toContain('إمساعد');
  });

  it('validates centralized environment config and unified ApiResponse/ApiError', () => {
    const env = getEnv();
    expect(env.TEST_DATABASE_URL).toContain('test');
    expect(API_ERROR_CODES).toHaveLength(18);
    expect(ApiErrorCodeSchema.parse('QUOTA_EXCEEDED')).toBe('QUOTA_EXCEEDED');

    const schema = createApiResponseSchema(z.object({ id: z.string() }));
    const okRes: ApiResponse<{ id: string }> = { ok: true, data: { id: '1' } };
    expect(schema.parse(okRes)).toEqual(okRes);

    const err = createApiError('QUOTA_EXCEEDED', 'تم تجاوز الحد الشهري');
    const errRes: ApiResponse<{ id: string }> = { ok: false, error: err };
    expect(schema.parse(errRes)).toEqual(errRes);
  });

  it('redacts secret fields in structured logger output', () => {
    const chunks: string[] = [];
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      chunks.push(String(chunk));
      return true;
    });
    try {
      const logger = createLogger('auth');
      logger.info('sign-in attempt', { password: 'secret-value', phone: '+218910000000' }, 'req-1');
      const parsed = JSON.parse(chunks.join('')) as { meta: Record<string, unknown> };
      expect(parsed.meta.password).toBe('[REDACTED]');
      expect(parsed.meta.phone).toBe('+218910000000');
    } finally {
      spy.mockRestore();
    }
  });
});
