'use client';

import Link from 'next/link';
import { useForgotPasswordForm } from '../../hooks/use-forgot-password-form';
import { LibyanPhoneInput } from './LibyanPhoneInput';

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

function ConfirmResetFields({
  otpCode,
  newPassword,
  onOtpChange,
  onPasswordChange,
  disabled,
}: {
  otpCode: string;
  newPassword: string;
  onOtpChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <>
      <div>
        <label htmlFor="forgot-otp" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          رمز التحقق <span className="text-red-600">*</span>
        </label>
        <input id="forgot-otp" type="text" dir="ltr" inputMode="numeric" required disabled={disabled} value={otpCode} onChange={(e) => onOtpChange(e.target.value)} className={`font-mono-digits ${INPUT_CLASS}`} />
      </div>
      <div>
        <label htmlFor="forgot-new-password" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          كلمة المرور الجديدة <span className="text-red-600">*</span>
        </label>
        <input id="forgot-new-password" type="password" required minLength={8} disabled={disabled} value={newPassword} onChange={(e) => onPasswordChange(e.target.value)} className={INPUT_CLASS} />
      </div>
    </>
  );
}

function ForgotNotices({ statusMsg, errorMsg }: { statusMsg: string | null; errorMsg: string | null }) {
  return (
    <>
      {statusMsg ? <div role="status" className="rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-sm text-orange-900 dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-200">{statusMsg}</div> : null}
      {errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{errorMsg}</div> : null}
    </>
  );
}

export function ForgotPasswordForm() {
  const s = useForgotPasswordForm();
  const buttonLabel = s.submitting ? 'جاري الإرسال...' : s.stage === 'confirm' ? 'تأكيد كلمة المرور الجديدة' : 'إرسال الرمز';

  return (
    <div>
      <p className="text-xl font-bold text-[#C23B00] dark:text-[#FF8B00]">منصة وفر</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">نسيت كلمة المرور</h1>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">يرسل رمز إلى رقمك المسجل. الرد موحد ولا يكشف وجود الحساب.</p>
      <form onSubmit={(e) => void s.handleSubmit(e)} className="mt-6 space-y-4">
        <input type="text" name="website" value={s.draft.website} onChange={(e) => s.updateField('website', e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <div>
          <label htmlFor="forgot-phone" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
            رقم الهاتف <span className="text-red-600">*</span>
          </label>
          <LibyanPhoneInput id="forgot-phone" value={s.draft.phone} onChange={(v) => s.updateField('phone', v)} disabled={s.submitting || s.stage === 'confirm'} />
        </div>
        {s.stage === 'confirm' ? <ConfirmResetFields otpCode={s.draft.otpCode} newPassword={s.draft.newPassword} onOtpChange={(v) => s.updateField('otpCode', v)} onPasswordChange={(v) => s.updateField('newPassword', v)} disabled={s.submitting} /> : null}
        <ForgotNotices statusMsg={s.statusMsg} errorMsg={s.errorMsg} />
        {s.stage !== 'done' ? <button type="submit" disabled={s.submitting} className="h-11 w-full rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]">{buttonLabel}</button> : null}
      </form>
      <div className="mt-5 text-center text-sm">
        <Link href="/sign-in" className="font-medium text-[#C23B00] hover:underline dark:text-[#FF8B00]">العودة إلى تسجيل الدخول</Link>
      </div>
    </div>
  );
}
