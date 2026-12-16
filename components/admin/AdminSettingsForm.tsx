'use client';

import { useEffect, useState } from 'react';
import { fetchAdminSettings, saveAdminSettings } from '../../lib/admin-client';
import { LIMITS } from '../../shared/constants';
import type { AdminPlatformSettingsDto } from '../../shared/contracts/index';

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

const EMPTY_SETTINGS: AdminPlatformSettingsDto = {
  smsEnabled: false, signupOtpRequired: false, passwordResetOtpRequired: false,
  contactPhone: '', contactWhatsapp: '', contactAddress: '', contactHours: '',
};

function OtpSettingsSection({ form, onPatch }: { form: AdminPlatformSettingsDto; onPatch: (n: Partial<AdminPlatformSettingsDto>) => void }) {
  return (
    <div className="space-y-3 border-b border-slate-200 pb-4 dark:border-[#2a3038]">
      <h2 className="text-base font-bold">مفاتيح التحقق OTP عبر SMS</h2>
      <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={form.smsEnabled} onChange={(e) => onPatch({ smsEnabled: e.target.checked })} className="h-4 w-4 accent-[#C23B00]" /><span>تفعيل مزود رسائل SMS (المفتاح الرئيسي)</span></label>
      <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={form.signupOtpRequired} onChange={(e) => onPatch({ signupOtpRequired: e.target.checked })} className="h-4 w-4 accent-[#C23B00]" /><span>طلب رمز OTP عند إنشاء حساب جديد</span></label>
      <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={form.passwordResetOtpRequired} onChange={(e) => onPatch({ passwordResetOtpRequired: e.target.checked })} className="h-4 w-4 accent-[#C23B00]" /><span>تفعيل استعادة كلمة المرور عبر OTP</span></label>
    </div>
  );
}

function ContactSettingsSection({ form, onPatch }: { form: AdminPlatformSettingsDto; onPatch: (n: Partial<AdminPlatformSettingsDto>) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div><label htmlFor="set-phone" className="mb-1 block text-sm font-medium">هاتف التواصل</label><input id="set-phone" dir="ltr" required value={form.contactPhone} onChange={(e) => onPatch({ contactPhone: e.target.value })} className={`font-mono-digits ${INPUT_CLASS}`} /></div>
      <div><label htmlFor="set-wa" className="mb-1 block text-sm font-medium">واتساب التواصل</label><input id="set-wa" dir="ltr" required value={form.contactWhatsapp} onChange={(e) => onPatch({ contactWhatsapp: e.target.value })} className={`font-mono-digits ${INPUT_CLASS}`} /></div>
      <div><label htmlFor="set-addr" className="mb-1 block text-sm font-medium">العنوان</label><input id="set-addr" required value={form.contactAddress} onChange={(e) => onPatch({ contactAddress: e.target.value })} className={INPUT_CLASS} /></div>
      <div><label htmlFor="set-hrs" className="mb-1 block text-sm font-medium">ساعات العمل</label><input id="set-hrs" required value={form.contactHours} onChange={(e) => onPatch({ contactHours: e.target.value })} className={INPUT_CLASS} /></div>
    </div>
  );
}

function useAdminSettingsState() {
  const [form, setForm] = useState<AdminPlatformSettingsDto>(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const patch = (next: Partial<AdminPlatformSettingsDto>) => setForm((p) => ({ ...p, ...next }));

  useEffect(() => {
    void fetchAdminSettings()
      .then((res) => { if (res.ok) setForm(res.data); else setErrorMsg(res.error.message); })
      .catch(() => setErrorMsg('تعذر تحميل الإعدادات'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatusMsg(null); setErrorMsg(null); setSaving(true);
    try {
      const res = await saveAdminSettings(form);
      if (!res.ok) setErrorMsg(res.error.message);
      else { setForm(res.data); setStatusMsg('تم حفظ الإعدادات وتسجيل العملية في سجل النشاط'); }
    } catch { setErrorMsg('تعذر حفظ الإعدادات'); }
    finally { setSaving(false); }
  }

  return { form, loading, saving, statusMsg, errorMsg, patch, handleSubmit };
}

export function AdminSettingsForm() {
  const s = useAdminSettingsState();
  if (s.loading) return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">إعدادات المنصة</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">الحدود العامة ثابتة في النظام ({LIMITS.MAX_FILE_DISPLAY} للملف، {LIMITS.MONTHLY_UPLOADS}/شهر، {LIMITS.ACTIVE_CATALOGS} نشط، {LIMITS.CART_MAX} بالسلة، {LIMITS.RETENTION_DAYS} يوما للاحتفاظ) ولا تعدل من هنا.</p>
      </div>
      <form onSubmit={(e) => void s.handleSubmit(e)} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <OtpSettingsSection form={s.form} onPatch={s.patch} />
        <ContactSettingsSection form={s.form} onPatch={s.patch} />
        {s.statusMsg ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">{s.statusMsg}</div> : null}
        {s.errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{s.errorMsg}</div> : null}
        <button type="submit" disabled={s.saving} className="h-10 rounded-lg bg-[#C23B00] px-5 text-sm font-semibold text-white hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F]">{s.saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</button>
      </form>
    </div>
  );
}
