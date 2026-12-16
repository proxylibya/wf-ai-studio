'use client';

import Link from 'next/link';
import { formatCatalogDate } from '../../lib/format-catalog';
import type { PublicCatalogItemDto } from '../../shared/contracts/index';

export interface LatestCatalogsSectionProps {
  catalogs: PublicCatalogItemDto[];
  loading: boolean;
}

function LatestCatalogCard({ cat }: { cat: PublicCatalogItemDto }) {
  return (
    <Link href={`/search?file=${cat.id}`} className="block rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#C23B00] dark:border-[#2a3038] dark:bg-[#1b1f24] dark:hover:border-[#FF8B00]">
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100" dir="ltr">{cat.originalFilename}</p>
        <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">مكتمل</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        <div>
          <span className="block text-slate-400">المورد</span>
          <span className="truncate font-medium text-slate-700 dark:text-slate-200">{cat.supplierName ?? '—'}</span>
        </div>
        <div>
          <span className="block text-slate-400">القطع</span>
          <span className="font-mono-digits font-semibold text-slate-900 dark:text-slate-100">{cat.partsCount}</span>
        </div>
        <div>
          <span className="block text-slate-400">آخر تحديث</span>
          <span className="font-mono-digits text-slate-700 dark:text-slate-200" dir="ltr">{formatCatalogDate(cat.updatedAt)}</span>
        </div>
      </div>
    </Link>
  );
}

export function LatestCatalogsSection({ catalogs, loading }: LatestCatalogsSectionProps) {
  return (
    <section aria-label="آخر الملفات المحدثة" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">آخر الملفات المحدثة</h2>
        <Link href="/catalogs" className="text-xs font-semibold text-[#C23B00] hover:underline dark:text-[#FF8B00]">كل الملفات</Link>
      </div>
      {loading ? (
        <div className="grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[#2a3038] dark:bg-[#1b1f24]" />
          ))}
        </div>
      ) : catalogs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-400">
          لا توجد ملفات كتالوج مرفوعة ومكتملة بعد.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {catalogs.map((cat) => <LatestCatalogCard key={cat.id} cat={cat} />)}
        </div>
      )}
    </section>
  );
}
