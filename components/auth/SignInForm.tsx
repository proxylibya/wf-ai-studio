'use client';

import Link from 'next/link';
import { useSignInForm } from '../../hooks/use-sign-in-form';
import { LibyanPhoneInput } from './LibyanPhoneInput';

export interface SignInFormProps {
  scope?: 'merchant' | 'admin';
}

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

function SignInFooterLinks({ scope }: { scope: 'merchant' | 'admin' }) {
  if (scope === 'admin') {
    return (
      <div className="mt-5 text-center text-sm">
        <Link href="/" className="font-medium text-[#C23B00] hover:underline dark:text-[#FF8B00]">
          العودة إلى الرئيسية
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-5 flex items-center justify-between text-sm">
      <Link href="/sign-up" className="font-medium text-[#C23B00] hover:underline dark:text-[#FF8B00]">
        إنشاء حساب
      </Link>
      <Link href="/forgot-password" className="font-medium text-[#C23B00] hover:underline dark:text-[#FF8B00]">
        نسيت كلمة المرور
      </Link>
    </div>
  );
}

function SignInFields({ s }: { s: ReturnType<typeof useSignInForm> }) {
  return (
    <>
      <input type="text" name="website" value={s.website} onChange={(e) => s.setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div>
        <label htmlFor="signin-phone" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          رقم الهاتف <span className="text-red-600">*</span>
        </label>
        <LibyanPhoneInput id="signin-phone" value={s.phone} onChange={s.setPhone} disabled={s.submitting} />
      </div>
      <div>
        <label htmlFor="signin-password" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          كلمة المرور <span className="text-red-600">*</span>
        </label>
        <input id="signin-password" name="password" type="password" required disabled={s.submitting} value={s.password} onChange={(e) => s.setPassword(e.target.value)} autoComplete="current-password" className={INPUT_CLASS} />
      </div>
    </>
  );
}

export function SignInForm({ scope = 'merchant' }: SignInFormProps) {
  const s = useSignInForm(scope);
  const title = scope === 'admin' ? 'دخول الإدارة' : 'تسجيل الدخول';
  const subtitle = scope === 'admin' ? 'منطقة إدارة منصة وفر برقم الهاتف وكلمة المرور.' : 'برقم هاتفك الليبي وكلمة المرور.';

  return (
    <div>
      <p className="text-xl font-bold text-[#C23B00] dark:text-[#FF8B00]">منصة وفر</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{title}</h1>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
      <form onSubmit={(e) => void s.handleSubmit(e)} className="mt-6 space-y-4">
        <SignInFields s={s} />
        {s.errorMsg ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {s.errorMsg}
          </div>
        ) : null}
        <button type="submit" disabled={s.submitting} className="h-11 w-full rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]">
          {s.submitting ? 'جاري التحقق...' : 'تسجيل الدخول'}
        </button>
      </form>
      <SignInFooterLinks scope={scope} />
    </div>
  );
}
