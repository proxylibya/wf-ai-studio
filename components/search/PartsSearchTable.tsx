'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react';
import { applySearchPatch, type SearchQueryPatch } from '../../lib/parts-client';
import { PAGE_SIZE_OPTIONS, PART_FAMILIES, type PartFamilyKey } from '../../shared/constants';
import type { GuestPartRowDto, MerchantPartRowDto, PartSearchQuery, PartSortKey, PartsSearchResponse } from '../../shared/contracts/index';
import { CartButton } from '../parts/CartButton';
import { PriceCell } from '../parts/PriceCell';
import { BidiCodeText } from '../ui/BidiCodeText';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { SearchFiltersPanel } from './SearchFiltersPanel';

type PartRow = GuestPartRowDto | MerchantPartRowDto;

export interface PartsSearchTableProps {
  query: PartSearchQuery;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  data: PartsSearchResponse | null;
  loading: boolean;
  refetching: boolean;
  bookmarkedIds: Set<string>;
  busyPartId: string | null;
  cartErrorMsg: string | null;
  onToggleCart: (partId: string, currentlyBookmarked: boolean) => void;
  onApplyQuery: (updater: (prev: PartSearchQuery) => PartSearchQuery) => void;
}

function isMerchantRow(row: PartRow): row is MerchantPartRowDto {
  return 'pricePrimary' in row;
}

function buildColumns(
  viewer: 'guest' | 'merchant',
  bookmarkedIds: Set<string>,
  busyPartId: string | null,
  onToggleCart: (partId: string, currentlyBookmarked: boolean) => void,
): DataTableColumn<PartRow>[] {
  const isM = viewer === 'merchant';
  const cols: DataTableColumn<PartRow>[] = [
    { key: 'itemNumber', label: 'رقم الصنف', widthClass: isM ? 'md:w-[11%]' : 'md:w-[12%]', render: (r) => <span className="font-mono-digits block truncate font-medium" title={r.itemNumber || undefined} dir="ltr">{r.itemNumber || '—'}</span> },
    { key: 'itemName', label: 'اسم الصنف', widthClass: isM ? 'md:w-[23%]' : 'md:w-[28%]', wrap: true, clampLines: 2, render: (r) => <span title={r.itemName}><BidiCodeText text={r.itemName} className="font-medium text-slate-900 dark:text-slate-100" /></span> },
    { key: 'carModel', label: 'موديل السيارة', widthClass: isM ? 'md:w-[13%]' : 'md:w-[14%]', wrap: true, clampLines: 1, hideBelowBreakpoint: 'md', render: (r) => <span title={r.carModel ?? undefined}><BidiCodeText text={r.carModel ?? '—'} className="text-slate-600 dark:text-slate-300" /></span> },
    { key: 'originalNumber', label: 'الرقم الأصلي', widthClass: isM ? 'md:w-[13%]' : 'md:w-[14%]', hideBelowBreakpoint: 'sm', render: (r) => <span className="font-mono-digits block truncate text-slate-700 dark:text-slate-300" title={r.originalNumber || undefined} dir="ltr">{r.originalNumber || '—'}</span> },
    { key: 'type', label: 'النوع', sortable: false, widthClass: isM ? 'md:w-[8%]' : 'md:w-[9%]', wrap: true, clampLines: 1, hideBelowBreakpoint: 'lg', render: (r) => <span title={r.type || undefined}><BidiCodeText text={r.type || '—'} className="text-slate-600 dark:text-slate-300" /></span> },
  ];
  if (isM) {
    cols.push({
      key: 'pricePrimary', label: 'السعر (د.ل)', widthClass: 'md:w-[12%]',
      render: (r) => (isMerchantRow(r) ? <PriceCell pricePrimary={r.pricePrimary} priceSecondaryAmount={r.priceSecondaryAmount} priceSecondaryLabel={r.priceSecondaryLabel} /> : null),
    });
  }
  cols.push(
    { key: 'supplierName', label: 'اسم شركة الموردة', widthClass: isM ? 'md:w-[15%]' : 'md:w-[18%]', render: (r) => <span title={r.supplierName} className="block truncate text-slate-700 dark:text-slate-300">{r.supplierName}</span> },
    { key: 'cart', label: '', sortable: false, align: 'center', widthClass: 'md:w-[5%]', render: (r) => <CartButton viewer={viewer} partName={r.itemName} bookmarked={isM && bookmarkedIds.has(r.id)} busy={busyPartId === r.id} onSelect={() => onToggleCart(r.id, isM && bookmarkedIds.has(r.id))} /> },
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
      <span className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
        <span className="font-mono-digits font-semibold" dir="ltr">{totalCount}</span>
        <span>قطعة</span>
      </span>
    </div>
  );
}

function SearchEmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">لا توجد قطع مطابقة لبحثك حاليا.</p>
      <div className="flex items-center justify-center gap-3">
        <button type="button" onClick={onReset} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2a3038] dark:text-slate-200">عرض كل القطع</button>
        <Link href="/catalogs" className="text-xs font-semibold text-[#C23B00] hover:underline dark:text-[#FF8B00]">تصفح الكتالوج</Link>
      </div>
    </div>
  );
}

function ActiveFamilyBadge({ family, onClear }: { family: PartFamilyKey; onClear: () => void }) {
  const label = PART_FAMILIES.find((item) => item.key === family)?.labelAr ?? family;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-medium text-[#9c3000] dark:border-orange-900/60 dark:bg-[#2a211b] dark:text-[#FF8B00]">
        <span>العائلة: {label}</span>
        <button type="button" onClick={onClear} aria-label="إزالة فلتر العائلة" className="rounded p-0.5 hover:bg-orange-100 dark:hover:bg-[#3a2c22]">
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}

function toggleSortQuery(prev: PartSearchQuery, key: string): PartSearchQuery {
  if (key === 'type' || key === 'cart') return prev;
  const sortKey = key as PartSortKey;
  return { ...prev, sort: sortKey, dir: prev.sort === sortKey && prev.dir === 'desc' ? 'asc' : 'desc', page: 1 };
}

export function PartsSearchTable({ query, searchInput, onSearchInputChange, data, loading, refetching, bookmarkedIds, busyPartId, cartErrorMsg, onToggleCart, onApplyQuery }: PartsSearchTableProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const viewer = data?.viewer ?? 'guest';
  const totalCount = data?.totalCount ?? 0;
  const patchQuery = (patch: SearchQueryPatch) => onApplyQuery((prev) => applySearchPatch(prev, patch));
  const resetFilters = () => onApplyQuery((prev) => ({ q: prev.q, supplier: [], sort: 'createdAt', dir: 'desc', page: 1, pageSize: PAGE_SIZE_OPTIONS[0] }));
  const resetAll = () => { onSearchInputChange(''); onApplyQuery(() => ({ q: '', supplier: [], sort: 'createdAt', dir: 'desc', page: 1, pageSize: PAGE_SIZE_OPTIONS[0] })); };
  const aboveTable = (
    <>
      {query.family ? <ActiveFamilyBadge family={query.family} onClear={() => patchQuery({ family: undefined })} /> : null}
      {filtersOpen && data ? <SearchFiltersPanel viewer={viewer} query={query} options={data.filters} totalCount={totalCount} onPatchQuery={patchQuery} onResetFilters={resetFilters} onClose={() => setFiltersOpen(false)} /> : null}
      {cartErrorMsg ? <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">{cartErrorMsg}</div> : null}
    </>
  );

  return (
    <DataTable
      rows={data?.items ?? []}
      rowKey={(row) => row.id}
      columns={buildColumns(viewer, bookmarkedIds, busyPartId, onToggleCart)}
      loading={loading || refetching}
      tableLayout="fixed"
      searchQuery={searchInput}
      onSearchChange={onSearchInputChange}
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
      emptyState={<SearchEmptyState onReset={resetAll} />}
    />
  );
}
