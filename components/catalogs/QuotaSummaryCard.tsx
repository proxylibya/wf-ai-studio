'use client';

import type { QuotaSummaryDto } from '../../shared/contracts/index';

function QuotaBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-4 text-sm">
        <span className="text-slate-600 dark:text-slate-400">{label}</span>
        <span className="font-mono-digits font-semibold text-slate-900 dark:text-slate-100" dir="ltr">
          {used} / {limit}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-700">
        <div
          className="h-full rounded bg-[#C23B00] transition-all dark:bg-[#FF8B00]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function QuotaSummaryCard({ quota }: { quota: QuotaSummaryDto | null }) {
  if (!quota) {
    return (
      <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[#2a3038] dark:bg-[#1b1f24]" />
    );
  }
  return (
    <section
      aria-label="ملخص حصص الرفع"
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2a3038] dark:bg-[#1b1f24]"
    >
      <div className="grid gap-5 md:grid-cols-2">
        <QuotaBar label="هذا الشهر" used={quota.monthlyUsed} limit={quota.monthlyLimit} />
        <QuotaBar label="ملف نشط مخزن" used={quota.activeUsed} limit={quota.activeLimit} />
      </div>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        حصة الشهر الميلادي، والملف النشط يحتسب حتى الحذف المنطقي.
      </p>
    </section>
  );
}
