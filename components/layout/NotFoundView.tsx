import Link from 'next/link';

export function NotFoundView() {
  return (
    <section className="py-4 text-center">
      <p className="font-mono-digits text-5xl font-bold tracking-tight text-[#C23B00] dark:text-[#FF8B00]">
        404
      </p>
      <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-slate-100">
        الصفحة غير موجودة
      </h1>
      <p className="mt-2.5 text-sm leading-7 text-slate-600 dark:text-slate-400">
        الرابط الذي فتحته لا يطابق أي صفحة في المنصة.
      </p>
      <div className="mt-6">
        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#C23B00] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]"
        >
          العودة إلى الرئيسية
        </Link>
      </div>
    </section>
  );
}
