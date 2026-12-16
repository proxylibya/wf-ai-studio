'use client';

import Link from 'next/link';
import { useContactForm } from '../../hooks/use-contact-form';
import type { ContactSettingsDto } from '../../shared/contracts/index';
import { LibyanPhoneInput } from '../auth/LibyanPhoneInput';

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

const TEXTAREA_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

function ContactInfoCard({ settings, loading }: { settings: ContactSettingsDto | null; loading: boolean }) {
  if (loading) {
    return (
      <div className="mt-5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#2a3038] dark:bg-[#22272e]" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-5 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        ))}
      </div>
    );
  }
  if (!settings) return null;
  const rows = [
    { label: 'الهاتف', value: settings.contactPhone, mono: true },
    { label: 'واتساب', value: settings.contactWhatsapp, mono: true },
    { label: 'العنوان', value: settings.contactAddress, mono: false },
    { label: 'ساعات العمل', value: settings.contactHours, mono: false },
  ];
  return (
    <dl className="mt-5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-[#2a3038] dark:bg-[#22272e]">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-wrap items-center justify-between gap-2">
          <dt className="text-slate-600 dark:text-slate-400">{row.label}</dt>
          <dd dir={row.mono ? 'ltr' : 'rtl'} className={`font-medium text-slate-900 dark:text-slate-100 ${row.mono ? 'font-mono-digits' : ''}`}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ContactFields({ s }: { s: ReturnType<typeof useContactForm> }) {
  return (
    <>
      <input type="text" name="website" value={s.fields.website} onChange={(e) => s.updateField('website', e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div>
        <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          الاسم <span className="text-red-600">*</span>
        </label>
        <input id="contact-name" name="name" type="text" required minLength={2} maxLength={120} disabled={s.submitting} value={s.fields.name} onChange={(e) => s.updateField('name', e.target.value)} className={INPUT_CLASS} />
      </div>
      <div>
        <label htmlFor="contact-phone" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          رقم الهاتف <span className="text-red-600">*</span>
        </label>
        <LibyanPhoneInput id="contact-phone" value={s.fields.phone} onChange={(val) => s.updateField('phone', val)} disabled={s.submitting} />
      </div>
      <div>
        <label htmlFor="contact-body" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          نص الرسالة <span className="text-red-600">*</span>
        </label>
        <textarea id="contact-body" name="body" rows={4} required minLength={5} maxLength={2000} disabled={s.submitting} value={s.fields.body} onChange={(e) => s.updateField('body', e.target.value)} className={TEXTAREA_CLASS} />
      </div>
    </>
  );
}

export function ContactForm() {
  const s = useContactForm();
  return (
    <div>
      <p className="text-xl font-bold text-[#C23B00] dark:text-[#FF8B00]">منصة وفر</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">اتصل بنا</h1>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
        أرسل استفسارك إلى إدارة المنصة، وسيصلك الرد عبر رقم الهاتف الذي تدخله.
      </p>
      <ContactInfoCard settings={s.settings} loading={s.loadingSettings} />
      <form onSubmit={(e) => void s.handleSubmit(e)} className="mt-6 space-y-4">
        <ContactFields s={s} />
        {s.errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{s.errorMsg}</div> : null}
        {s.successMsg ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">{s.successMsg}</div> : null}
        <button type="submit" disabled={s.submitting} className="h-11 w-full rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]">
          {s.submitting ? 'جاري الإرسال...' : 'إرسال'}
        </button>
      </form>
      <div className="mt-5 text-start text-sm">
        <Link href="/" className="font-medium text-[#C23B00] hover:underline dark:text-[#FF8B00]">
          العودة إلى الرئيسية
        </Link>
      </div>
    </div>
  );
}
