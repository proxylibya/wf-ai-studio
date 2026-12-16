'use client';

import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '../../shared/constants';

export interface DataTablePaginationProps {
  page: number;
  pageSize: PageSizeOption;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
}

function PageSizeSelect({
  pageSize,
  onPageSizeChange,
}: {
  pageSize: PageSizeOption;
  onPageSizeChange: (size: PageSizeOption) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span>عدد الصفوف:</span>
      <select
        aria-label="حجم الصفحة"
        value={pageSize}
        onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSizeOption)}
        className="font-mono-digits rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-900 dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-100"
      >
        {PAGE_SIZE_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    </div>
  );
}

export function DataTablePagination({ page, pageSize, totalCount, onPageChange, onPageSizeChange }: DataTablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
      <PageSizeSelect pageSize={pageSize} onPageSizeChange={onPageSizeChange} />
      <div className="flex items-center gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 disabled:opacity-40 dark:border-[#2a3038] dark:bg-[#1b1f24]">السابق</button>
        <span className="font-mono-digits px-2">{page} / {totalPages}</span>
        <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 disabled:opacity-40 dark:border-[#2a3038] dark:bg-[#1b1f24]">التالي</button>
      </div>
    </div>
  );
}
