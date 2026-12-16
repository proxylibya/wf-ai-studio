'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { applySearchPatch, type SearchQueryPatch } from '../../lib/parts-client';
import { PAGE_SIZE_OPTIONS } from '../../shared/constants';
import type {
  GuestPartRowDto,
  MerchantPartRowDto,
  PartSearchQuery,
  PartSortKey,
  PartsSearchResponse,
} from '../../shared/contracts/index';
import { CartButton } from '../parts/CartButton';
import { PriceCell } from '../parts/PriceCell';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { SearchFiltersPanel } from './SearchFiltersPanel';

type PartRow = GuestPartRowDto | MerchantPartRowDto;

export interface PartsSearchTableProps {
  query: PartSearchQuery;
  data: PartsSearchResponse | null;
  loading: boolean;
  refetching: boolean;
  onApplyQuery: (updater: (prev: PartSearchQuery) => PartSearchQuery) => void;
}

function isMerchantRow(row: PartRow): row is MerchantPartRowDto {
  return 'pricePrimary' in row;
}

function buildColumns(viewer: 'guest' | 'merchant', onCartClick: (name: string) => void): DataTableColumn<PartRow>[] {
  const cols: DataTableColumn<PartRow>[] = [
    { key: 'itemNumber', label: 'رقم الصنف', render: (r) => <span className="font-mono-digits font-medium" dir="ltr">{r.itemNumber || '—'}</span> },
    { key: 'itemName', label: 'اسم الصنف', render: (r) => <span className="font-medium text-slate-900 dark:text-slate-100">{r.itemName}</span> },
    { key: 'carModel', label: 'موديل السيارة', render: (r) => <span className="text-slate-600 dark:text-slate-300">{r.carModel ?? '—'}</span> },
    { key: 'originalNumber', label: 'الرقم الأصلي', render: (r) => <span className="font-mono-digits text-slate-700 dark:text-slate-300" dir="ltr">{r.originalNumber || '—'}</span> },
    { key: 'type', label: 'النوع', sortable: false, render: (r) => <span className="text-slate-600 dark:text-slate-300">{r.type || '—'}</span> },
  ];
  if (viewer === 'merchant') {
    cols.push({
      key: 'pricePrimary',
      label: 'السعر (د.ل)',
      render: (r) => (isMerchantRow(r) ? <PriceCell pricePrimary={r.pricePrimary} priceSecondaryAmount={r.priceSecondaryAmount} priceSecondaryLabel={r.priceSecondaryLabel} /> : null),
    });
  }
  cols.push(
    { key: 'supplierName', label: 'اسم شركة الموردة', render: (r) => <span className="text-slate-700 dark:text-slate-300">{r.supplierName}</span> },
    { key: 'cart', label: '', sortable: false, align: 'center', render: (r) => <CartButton viewer={viewer} partName={r.itemName} onSelect={() => onCartClick(r.itemName)} /> },
  );
  return cols;
}

function FilterToolbarControls({ open, totalCount, onToggle }: { open: boolean; totalCount: number; onToggle: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onToggle} aria-expanded={open} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-200 dark:hover:bg-[#22272e]">
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        <span>فلترة</span>
        {open ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
      </button>
      <span className="text-sm text-slate-600 dark:text-slate-300"><span className="font-mono-digits font-semibold">{totalCount}</span> قطعة</span>
    </div>
  );
}

function SearchEmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">لا توجد قطع مطابقة لبحثك حاليًا.</p>
      <div className="flex items-center justify-center gap-3">
        <button type="button" onClick={onReset} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2a3038] dark:text-slate-200">عرض كل القطع</button>
        <Link href="/catalogs" className="text-xs font-semibold text-[#C23B00] hover:underline dark:text-[#FF8B00]">تصفح الكتالوج</Link>
      </div>
    </div>
  );
}

function resetQuery(prev: PartSearchQuery): PartSearchQuery {
  return { q: prev.q, supplier: [], sort: 'createdAt', dir: 'desc', page: 1, pageSize: PAGE_SIZE_OPTIONS[0] };
}

function toggleSortQuery(prev: PartSearchQuery, key: string): PartSearchQuery {
  if (key === 'type' || key === 'cart') return prev;
  const sortKey = key as PartSortKey;
  return { ...prev, sort: sortKey, dir: prev.sort === sortKey && prev.dir === 'desc' ? 'asc' : 'desc', page: 1 };
}

export function PartsSearchTable({ query, data, loading, refetching, onApplyQuery }: PartsSearchTableProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cartNote, setCartNote] = useState<string | null>(null);
  const viewer = data?.viewer ?? 'guest';
  const totalCount = data?.totalCount ?? 0;
  const patchQuery = (patch: SearchQueryPatch) => onApplyQuery((prev) => applySearchPatch(prev, patch));
  const resetFilters = () => onApplyQuery(resetQuery);
  const aboveTable = (
    <>
      {filtersOpen && data ? <SearchFiltersPanel viewer={viewer} query={query} options={data.filters} totalCount={totalCount} onPatchQuery={patchQuery} onResetFilters={resetFilters} onClose={() => setFiltersOpen(false)} /> : null}
      {cartNote ? <div role="status" className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-[#9c3000] dark:border-orange-900/60 dark:bg-[#2a211b] dark:text-[#FF8B00]">{cartNote}</div> : null}
    </>
  );

  return (
    <DataTable
      rows={data?.items ?? []}
      rowKey={(row) => row.id}
      columns={buildColumns(viewer, (name) => setCartNote(`القطعة «${name}» جاهزة للإضافة — تفعيل السلة في الخطوة القادمة`))}
      loading={loading || refetching}
      searchQuery={query.q}
      onSearchChange={(q) => patchQuery({ q })}
      searchPlaceholder="ابحث باسم الصنف أو رقمه أو الرقم الأصلي"
      sortKey={query.sort}
      sortDir={query.dir}
      onSortChange={(key) => onApplyQuery((prev) => toggleSortQuery(prev, key))}
      page={query.page}
      pageSize={query.pageSize}
      totalCount={totalCount}
      onPageChange={(page) => onApplyQuery((prev) => ({ ...prev, page }))}
      onPageSizeChange={(pageSize) => onApplyQuery((prev) => ({ ...prev, pageSize, page: 1 }))}
      toolbarExtra={<FilterToolbarControls open={filtersOpen} totalCount={totalCount} onToggle={() => setFiltersOpen((o) => !o)} />}
      aboveTable={aboveTable}
      emptyState={<SearchEmptyState onReset={resetFilters} />}
    />
  );
}
