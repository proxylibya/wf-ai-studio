import Link from 'next/link';
import { LogIn } from 'lucide-react';

export function AuthRequiredNotice({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{title}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        هذه الصفحة متاحة للتجار المسجلين فقط. سجل الدخول للمتابعة.
      </p>
      <Link
        href="/sign-in"
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#C23B00] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950 dark:hover:bg-[#e57c00]"
      >
        <LogIn className="h-4 w-4" aria-hidden="true" />
        <span>تسجيل الدخول</span>
      </Link>
    </div>
  );
}
