import Link from 'next/link';
import { ArrowRight, Layers } from 'lucide-react';

export interface PlaceholderPageProps {
  title: string;
  description: string;
  scopeLabel: string;
  backHref: string;
  backLabel: string;
  embedded?: boolean;
}

export function PlaceholderPage({
  title,
  description,
  scopeLabel,
  backHref,
  backLabel,
  embedded = false,
}: PlaceholderPageProps) {
  const cardCls = embedded
    ? 'w-full'
    : 'w-full max-w-xl rounded-xl border border-slate-200 bg-white p-7 shadow-sm dark:border-[#2a3038] dark:bg-[#1b1f24]';
  const wrapCls = embedded ? '' : 'flex items-center justify-center py-10';

  return (
    <div className={wrapCls}>
      <section className={cardCls}>
        <div className="mb-4 flex items-center gap-3 text-slate-700 dark:text-slate-200">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-[#C23B00] dark:bg-[#2a211b] dark:text-[#FF8B00]">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-[#252b33] dark:text-slate-200">
            {scopeLabel}
          </span>
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{title}</h1>
        <p className="mt-2.5 text-sm leading-7 text-slate-600 dark:text-slate-400">{description}</p>
        <div className="mt-6">
          <Link href={backHref} className="inline-flex items-center gap-2 rounded-lg bg-[#C23B00] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#a83300] dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]">
            <span>{backLabel}</span>
            <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
