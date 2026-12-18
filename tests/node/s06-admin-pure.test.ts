import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdminPartPayloadSchema,
  AdminPlatformSettingsSchema,
  AdminUpdateUserRequestSchema,
} from '../../shared/contracts/index';
import { LIMITS } from '../../shared/constants';

void test('AdminPlatformSettingsSchema enforces +218 format for phone and whatsapp', () => {
  const valid = AdminPlatformSettingsSchema.safeParse({
    smsEnabled: true,
    signupOtpRequired: false,
    passwordResetOtpRequired: false,
    contactPhone: '+218 91 000 0000',
    contactWhatsapp: '+218921234567',
    contactAddress: 'طرابلس — ليبيا',
    contactHours: 'السبت - الخميس',
  });
  assert.equal(valid.success, true);

  const invalidPhone = AdminPlatformSettingsSchema.safeParse({
    smsEnabled: false,
    signupOtpRequired: false,
    passwordResetOtpRequired: false,
    contactPhone: '0910000000',
    contactWhatsapp: '+218921234567',
    contactAddress: 'طرابلس — ليبيا',
    contactHours: 'السبت - الخميس',
  });
  assert.equal(invalidPhone.success, false);

  const invalidWhatsapp = AdminPlatformSettingsSchema.safeParse({
    smsEnabled: false,
    signupOtpRequired: false,
    passwordResetOtpRequired: false,
    contactPhone: '+218910000000',
    contactWhatsapp: '+201001234567',
    contactAddress: 'طرابلس — ليبيا',
    contactHours: 'السبت - الخميس',
  });
  assert.equal(invalidWhatsapp.success, false);
});

void test('AdminUpdateUserRequestSchema enforces admin quota override ceilings', () => {
  const ok = AdminUpdateUserRequestSchema.safeParse({
    monthlyQuotaOverride: LIMITS.ADMIN_MONTHLY_OVERRIDE,
    activeQuotaOverride: LIMITS.ADMIN_ACTIVE_OVERRIDE,
  });
  assert.equal(ok.success, true);

  const overMonthly = AdminUpdateUserRequestSchema.safeParse({
    monthlyQuotaOverride: LIMITS.ADMIN_MONTHLY_OVERRIDE + 1,
  });
  assert.equal(overMonthly.success, false);

  const zeroActive = AdminUpdateUserRequestSchema.safeParse({
    activeQuotaOverride: 0,
  });
  assert.equal(zeroActive.success, false);
});

void test('AdminPartPayloadSchema validates required part fields and trims whitespace', () => {
  const ok = AdminPartPayloadSchema.safeParse({
    supplierId: 'sup-1',
    itemNumber: ' P-100 ',
    itemName: ' فلتر زيت ',
    originalNumber: ' OEM-1 ',
    type: ' أصلي ',
    family: 'filters',
  });
  assert.equal(ok.success, true);
  if (ok.success) {
    assert.equal(ok.data.itemNumber, 'P-100');
    assert.equal(ok.data.itemName, 'فلتر زيت');
  }
});
