'use client';

import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PAGE_SIZE_OPTIONS } from '../../shared/constants';
import type { LabRowDto } from '../../shared/contracts/index';
import { BidiCodeText } from '../ui/BidiCodeText';
import { FLAG_LABELS, LAB_FILTERS, matchesLabFilter, matchesLabQuery, type LabRowFilter } from './lab-row-labels';

function FilterButtons({ filter, onChange }: { filter: LabRowFilter; onChange: (next: LabRowFilter) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {LAB_FILTERS.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onChange(item.key)}
          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${filter === item.key ? 'border-[#C23B00] bg-[#C23B00] text-white dark:border-[#FF8B00] dark:bg-[#FF8B00] dark:text-slate-950' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-300'}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function LabRowsFilterBar(props: {
  filter: LabRowFilter;
  query: string;
  pageSize: number;
  totalCount: number;
  onFilterChange: (next: LabRowFilter) => void;
  onQueryChange: (next: string) => void;
  onPageSizeChange: (next: number) => void;
}) {
  return (
    <div className="space-y-3 border-b border-slate-200 p-4 dark:border-[#2a3038]">
      <FilterButtons filter={props.filter} onChange={props.onFilterChange} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <input type="search" value={props.query} onChange={(e) => props.onQueryChange(e.target.value)} placeholder="بحث برقم الصنف، الاسم، OEM، الموديل، أو النص الأصلي..." className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pe-3 ps-8 text-xs text-slate-900 dark:border-[#343b45] dark:bg-[#131619] dark:text-slate-100" />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>المطابق: <strong className="font-mono-digits text-slate-800 dark:text-slate-100">{props.totalCount}</strong></span>
          <select aria-label="عدد الصفوف في الصفحة" value={props.pageSize} onChange={(e) => props.onPageSizeChange(Number(e.target.value))} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 dark:border-[#343b45] dark:bg-[#131619] dark:text-slate-200">
            {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} / صفحة</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}

function LabRowItem({ row }: { row: LabRowDto }) {
  const confTone = row.confidence >= 0.8 ? 'text-emerald-700 dark:text-emerald-400' : row.confidence >= 0.65 ? 'text-slate-700 dark:text-slate-300' : 'text-amber-700 dark:text-amber-400';
  return (
    <tr className="border-b border-slate-100 align-top hover:bg-slate-50/70 dark:border-[#2a3038]/60 dark:hover:bg-white/[0.02]">
      <td className="font-mono-digits whitespace-nowrap px-3 py-2 text-[11px] text-slate-500">ص {row.pageNumber}</td>
      <td className="font-mono-digits whitespace-nowrap px-3 py-2 font-semibold text-slate-900 dark:text-slate-100" dir="ltr">{row.itemNumber || '—'}</td>
      <td className="min-w-[14rem] px-3 py-2 text-slate-800 dark:text-slate-200"><div><BidiCodeText text={row.itemName} /></div><div className="mt-1 text-[10px] text-slate-400">الأصل: <BidiCodeText text={row.rawText} /></div></td>
      <td className="font-mono-digits whitespace-nowrap px-3 py-2 text-slate-700 dark:text-slate-200" dir="ltr">{row.originalNumber || '—'}</td>
      <td className="px-3 py-2 text-slate-700 dark:text-slate-200"><BidiCodeText text={row.carModel || '—'} /></td>
      <td className="px-3 py-2 text-slate-600 dark:text-slate-300"><BidiCodeText text={row.type || '—'} /></td>
      <td className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400"><BidiCodeText text={row.technicalNotes || '—'} /></td>
      <td className="font-mono-digits whitespace-nowrap px-3 py-2 text-slate-900 dark:text-slate-100"><div>{row.pricePrimary ?? '—'}</div>{row.priceSecondaryAmount ? <div className="text-[10px] text-slate-400">{row.priceSecondaryLabel}: {row.priceSecondaryAmount}</div> : null}</td>
      <td className="px-3 py-2"><div className={`font-mono-digits text-[11px] font-semibold ${confTone}`}>{Math.round(row.confidence * 100)}%</div><div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{row.flags.slice(0, 3).map((f) => FLAG_LABELS[f]).join(' · ')}</div></td>
    </tr>
  );
}

function LabPagination({ pageIdx, totalPages, onChange }: { pageIdx: number; totalPages: number; onChange: (next: number) => void }) {
  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600 dark:border-[#2a3038] dark:text-slate-300">
      <span className="font-mono-digits">صفحة {pageIdx + 1} من {totalPages}</span>
      <div className="flex gap-2">
        <button type="button" disabled={pageIdx === 0} onClick={() => onChange(Math.max(0, pageIdx - 1))} className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40 dark:border-[#2a3038]">السابق</button>
        <button type="button" disabled={pageIdx >= totalPages - 1} onClick={() => onChange(Math.min(totalPages - 1, pageIdx + 1))} className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40 dark:border-[#2a3038]">التالي</button>
      </div>
    </div>
  );
}

export function LabRowsTable({ rows, selectedPage }: { rows: LabRowDto[]; selectedPage: number | null }) {
  const [filter, setFilter] = useState<LabRowFilter>('all');
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(20);
  const [pageIdx, setPageIdx] = useState(0);
  const filtered = useMemo(() => rows.filter((r) => (selectedPage === null || r.pageNumber === selectedPage) && matchesLabFilter(r, filter) && matchesLabQuery(r, query)), [rows, selectedPage, filter, query]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePageIdx = Math.min(pageIdx, totalPages - 1);
  const slice = filtered.slice(safePageIdx * pageSize, (safePageIdx + 1) * pageSize);
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <LabRowsFilterBar filter={filter} query={query} pageSize={pageSize} totalCount={filtered.length} onFilterChange={(n) => { setFilter(n); setPageIdx(0); }} onQueryChange={(n) => { setQuery(n); setPageIdx(0); }} onPageSizeChange={(n) => { setPageSize(n); setPageIdx(0); }} />
      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-300">
            <tr><th className="px-3 py-2 font-semibold">الصفحة</th><th className="px-3 py-2 font-semibold">رقم الصنف</th><th className="px-3 py-2 font-semibold">الاسم / النص الأصلي</th><th className="px-3 py-2 font-semibold">OEM</th><th className="px-3 py-2 font-semibold">الموديل</th><th className="px-3 py-2 font-semibold">الشركة/النوع</th><th className="px-3 py-2 font-semibold">ملاحظات تقنية</th><th className="px-3 py-2 font-semibold">السعر (د.ل)</th><th className="px-3 py-2 font-semibold">الثقة والوسوم</th></tr>
          </thead>
          <tbody>
            {slice.length === 0 ? <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">لا توجد صفوف مطابقة للفلتر الحالي.</td></tr> : slice.map((row) => <LabRowItem key={row.id} row={row} />)}
          </tbody>
        </table>
      </div>
      <LabPagination pageIdx={safePageIdx} totalPages={totalPages} onChange={setPageIdx} />
    </div>
  );
}
