'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '../../shared/constants';
import type { BookmarkPartItemDto } from '../../shared/contracts/index';
import { BidiCodeText } from '../ui/BidiCodeText';
import { DataTable, type DataTableColumn } from '../ui/DataTable';

export interface CartTableProps {
  items: BookmarkPartItemDto[];
  loading: boolean;
  busyPartId: string | null;
  onRemove: (partId: string) => void;
}

type CartSortKey = 'itemNumber' | 'itemName' | 'carModel' | 'originalNumber' | 'supplierName' | 'createdAt';

function compareCartItems(a: BookmarkPartItemDto, b: BookmarkPartItemDto, key: CartSortKey, dir: 'asc' | 'desc'): number {
  const factor = dir === 'asc' ? 1 : -1;
  if (key === 'createdAt') return a.createdAt.localeCompare(b.createdAt) * factor;
  if (key === 'carModel') return (a.carModel ?? '').localeCompare(b.carModel ?? '', 'ar') * factor;
  return a[key].localeCompare(b[key], 'ar') * factor;
}

function buildCartColumns(busyPartId: string | null, onRemove: (partId: string) => void): DataTableColumn<BookmarkPartItemDto>[] {
  return [
    { key: 'itemNumber', label: 'رقم الصنف', render: (r) => <span className="font-mono-digits font-medium" dir="ltr">{r.itemNumber || '—'}</span> },
    { key: 'itemName', label: 'اسم الصنف', render: (r) => <BidiCodeText text={r.itemName} className="font-medium text-slate-900 dark:text-slate-100" /> },
    { key: 'carModel', label: 'موديل السيارة', render: (r) => <BidiCodeText text={r.carModel ?? '—'} className="text-slate-600 dark:text-slate-300" /> },
    { key: 'originalNumber', label: 'الرقم الأصلي', render: (r) => <span className="font-mono-digits text-slate-700 dark:text-slate-300" dir="ltr">{r.originalNumber || '—'}</span> },
    { key: 'supplierName', label: 'اسم شركة الموردة', render: (r) => <span className="text-slate-700 dark:text-slate-300">{r.supplierName}</span> },
    {
      key: 'action',
      label: 'إجراء',
      sortable: false,
      align: 'center',
      render: (r) => (
        <button
          type="button"
          disabled={busyPartId === r.partId}
          onClick={() => onRemove(r.partId)}
          aria-label={`حذف ${r.itemName} من السلة`}
          title="حذف من السلة"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/30"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      ),
    },
  ];
}

function CartEmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {filtered ? 'لا توجد قطع مطابقة لبحثك داخل السلة.' : 'لا توجد قطع محفوظة في سلتك حاليا.'}
      </p>
      <Link href="/search" className="inline-flex items-center rounded-lg bg-[#C23B00] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950 dark:hover:bg-[#e57c00]">
        استكشاف القطع في بحث وفر
      </Link>
    </div>
  );
}

function filterAndSortCartItems(items: BookmarkPartItemDto[], search: string, sortKey: CartSortKey, sortDir: 'asc' | 'desc') {
  const q = search.trim().toLowerCase();
  const list = q
    ? items.filter((r) => `${r.itemNumber} ${r.itemName} ${r.carModel ?? ''} ${r.originalNumber} ${r.supplierName}`.toLowerCase().includes(q))
    : items;
  return [...list].sort((a, b) => compareCartItems(a, b, sortKey, sortDir));
}

export function CartTable({ items, loading, busyPartId, onRemove }: CartTableProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<CartSortKey>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(PAGE_SIZE_OPTIONS[0]);

  const filtered = useMemo(() => filterAndSortCartItems(items, search, sortKey, sortDir), [items, search, sortKey, sortDir]);
  const pagedRows = useMemo(() => filtered.slice((page - 1) * pageSize, page * pageSize), [filtered, page, pageSize]);

  return (
    <DataTable
      rows={pagedRows}
      rowKey={(row) => row.id}
      columns={buildCartColumns(busyPartId, onRemove)}
      loading={loading}
      searchQuery={search}
      onSearchChange={(val) => { setSearch(val); setPage(1); }}
      searchPlaceholder="ابحث داخل السلة برقم الصنف أو الاسم أو المورد"
      sortKey={sortKey}
      sortDir={sortDir}
      onSortChange={(key) => {
        if (key === 'action') return;
        const nextKey = key as CartSortKey;
        setSortDir((prev) => (sortKey === nextKey && prev === 'desc' ? 'asc' : 'desc'));
        setSortKey(nextKey);
        setPage(1);
      }}
      page={page}
      pageSize={pageSize}
      totalCount={filtered.length}
      onPageChange={setPage}
      onPageSizeChange={(next) => { setPageSize(next); setPage(1); }}
      emptyState={<CartEmptyState filtered={search.trim().length > 0} />}
    />
  );
}
