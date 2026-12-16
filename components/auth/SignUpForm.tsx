'use client';

import Link from 'next/link';
import { useSignUpForm } from '../../hooks/use-sign-up-form';
import { SignUpFields } from './SignUpFields';

function FormAlerts({ statusMsg, errorMsg }: { statusMsg: string | null; errorMsg: string | null }) {
  return (
    <>
      {statusMsg ? (
        <div role="status" className="rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-sm text-orange-900 dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-200">
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {errorMsg}
        </div>
      ) : null}
    </>
  );
}

export function SignUpForm() {
  const s = useSignUpForm();
  const submitLabel = s.submitting ? 'جاري التنفيذ...' : s.otpStep ? 'تأكيد الرمز وإنشاء الحساب' : 'إنشاء الحساب';

  return (
    <div>
      <p className="text-xl font-bold text-[#C23B00] dark:text-[#FF8B00]">منصة وفر</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">إنشاء حساب</h1>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
        المنصة ليبية: الرقم يبدأ دائما بـ 218+ بلا محدد رمز اتصال.
      </p>
      <form onSubmit={(e) => void s.handleSubmit(e)} className="mt-5 space-y-4">
        <input type="text" name="website" value={s.fields.website} onChange={(e) => s.updateField('website', e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <SignUpFields fields={s.fields} updateField={s.updateField} otpStep={s.otpStep} submitting={s.submitting} />
        <FormAlerts statusMsg={s.statusMsg} errorMsg={s.errorMsg} />
        <button type="submit" disabled={s.submitting} className="h-11 w-full rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]">
          {submitLabel}
        </button>
      </form>
      <div className="mt-5 text-center text-sm">
        <Link href="/sign-in" className="font-medium text-[#C23B00] hover:underline dark:text-[#FF8B00]">
          لديك حساب؟ تسجيل الدخول
        </Link>
      </div>
    </div>
  );
}
