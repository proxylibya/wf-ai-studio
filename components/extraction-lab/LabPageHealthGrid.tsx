'use client';

import type { PageHealthDto } from '../../shared/contracts/index';

interface LabPageHealthGridProps {
  pages: PageHealthDto[];
  selectedPage: number | null;
  onSelectPage: (pageNumber: number | null) => void;
}

function pageButtonStyle(page: PageHealthDto, isSelected: boolean): string {
  if (isSelected) {
    return 'border-[#C23B00] bg-[#C23B00] text-white dark:border-[#FF8B00] dark:bg-[#FF8B00] dark:text-slate-950';
  }
  if (page.anomalyCount > 0) {
    return 'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200';
  }
  if (page.mergedRows > 0) {
    return 'border-sky-200 bg-sky-50 text-sky-900 hover:border-sky-400 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200';
  }
  return 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-300';
}

export function LabPageHealthGrid({ pages, selectedPage, onSelectPage }: LabPageHealthGridProps) {
  const anomalyPages = pages.filter((p) => p.anomalyCount > 0).length;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">خريطة صحة الصفحات ({pages.length})</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            صفحات بها تنبيهات: <span className="font-mono-digits font-semibold">{anomalyPages}</span> · انقر على أي صفحة لعزل صفوفها
          </p>
        </div>
        {selectedPage !== null ? (
          <button
            type="button"
            onClick={() => onSelectPage(null)}
            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#C23B00] hover:text-[#C23B00] dark:border-[#2a3038] dark:text-slate-200"
          >
            إظهار جميع الصفحات
          </button>
        ) : null}
      </div>
      <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pe-1">
        {pages.map((page) => (
          <button
            key={page.pageNumber}
            type="button"
            title={`صفحة ${page.pageNumber}: ${page.rowCount} صف · مدموج ${page.mergedRows} · تنبيهات ${page.anomalyCount}`}
            onClick={() => onSelectPage(selectedPage === page.pageNumber ? null : page.pageNumber)}
            className={`font-mono-digits h-7 min-w-[2.25rem] rounded border px-1.5 text-[11px] font-medium transition-colors ${pageButtonStyle(page, selectedPage === page.pageNumber)}`}
          >
            {page.pageNumber}
          </button>
        ))}
      </div>
    </div>
  );
}
