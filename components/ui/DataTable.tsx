'use client';

import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import type { PageSizeOption } from '../../shared/constants';
import { DataTablePagination } from './DataTablePagination';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  align?: 'start' | 'center';
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  rows: T[];
  rowKey: (row: T) => string;
  columns: DataTableColumn<T>[];
  loading?: boolean;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  sortKey?: string;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (key: string) => void;
  page: number;
  pageSize: PageSizeOption;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
  toolbarExtra?: ReactNode;
  aboveTable?: ReactNode;
  emptyState: ReactNode;
}

function SortIcon({ active, dir }: { active: boolean; dir: 'asc' | 'desc' }) {
  if (!active) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />;
  return dir === 'asc'
    ? <ArrowUp className="h-3.5 w-3.5 text-[#C23B00] dark:text-[#FF8B00]" aria-hidden="true" />
    : <ArrowDown className="h-3.5 w-3.5 text-[#C23B00] dark:text-[#FF8B00]" aria-hidden="true" />;
}

function TableHead<T>({ columns, sortKey, sortDir, onSortChange }: { columns: DataTableColumn<T>[]; sortKey?: string; sortDir: 'asc' | 'desc'; onSortChange?: (key: string) => void }) {
  return (
    <thead>
      <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 dark:border-[#2a3038] dark:bg-[#22272e] dark:text-slate-200">
        {columns.map((col) => {
          const canSort = col.sortable !== false && Boolean(onSortChange);
          return (
            <th key={col.key} scope="col" className={`whitespace-nowrap px-4 py-3 font-semibold ${col.align === 'center' ? 'text-center' : 'text-start'}`}>
              {canSort ? (
                <button type="button" onClick={() => onSortChange?.(col.key)} className="inline-flex items-center gap-1.5 hover:text-[#C23B00] dark:hover:text-[#FF8B00]">
                  <span>{col.label}</span>
                  <SortIcon active={sortKey === col.key} dir={sortDir} />
                </button>
              ) : (
                <span>{col.label}</span>
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

function TableBody<T>({ rows, rowKey, columns, loading }: { rows: T[]; rowKey: (row: T) => string; columns: DataTableColumn<T>[]; loading: boolean }) {
  if (loading) {
    return (
      <tbody className="divide-y divide-slate-200 dark:divide-[#2a3038]">
        {Array.from({ length: 6 }).map((_, idx) => (
          <tr key={`skeleton-${idx}`}>
            {columns.map((col) => (
              <td key={col.key} className="px-4 py-3.5"><div className="h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-700" /></td>
            ))}
          </tr>
        ))}
      </tbody>
    );
  }
  if (rows.length === 0) return null;
  return (
    <tbody className="divide-y divide-slate-200 dark:divide-[#2a3038]">
      {rows.map((row) => (
        <tr key={rowKey(row)} className="hover:bg-slate-50/80 dark:hover:bg-[#22272e]/60">
          {columns.map((col) => (
            <td key={col.key} className={`whitespace-nowrap px-4 py-3 ${col.align === 'center' ? 'text-center' : 'text-start'}`}>{col.render(row)}</td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

export function DataTable<T>(props: DataTableProps<T>) {
  return (
    <div className="space-y-4">
      {(props.onSearchChange || props.toolbarExtra) ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {props.onSearchChange ? (
            <div className="relative min-w-[240px] flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={props.searchQuery ?? ''}
                onChange={(e) => props.onSearchChange?.(e.target.value)}
                placeholder={props.searchPlaceholder ?? 'ابحث...'}
                aria-label={props.searchPlaceholder ?? 'ابحث...'}
                className="w-full rounded-lg border border-slate-200 bg-white py-2 ps-9 pe-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-100 dark:focus:border-[#FF8B00]"
              />
            </div>
          ) : <div />}
          {props.toolbarExtra}
        </div>
      ) : null}
      {props.aboveTable}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <TableHead columns={props.columns} sortDir={props.sortDir ?? 'desc'} {...(props.sortKey ? { sortKey: props.sortKey } : {})} {...(props.onSortChange ? { onSortChange: props.onSortChange } : {})} />
            <TableBody rows={props.rows} rowKey={props.rowKey} columns={props.columns} loading={props.loading ?? false} />
          </table>
        </div>
        {!props.loading && props.rows.length === 0 ? (
          <div className="border-t border-slate-200 px-4 py-10 text-center dark:border-[#2a3038]">
            {props.emptyState}
          </div>
        ) : null}
      </div>
      <DataTablePagination page={props.page} pageSize={props.pageSize} totalCount={props.totalCount} onPageChange={props.onPageChange} onPageSizeChange={props.onPageSizeChange} />
    </div>
  );
}
