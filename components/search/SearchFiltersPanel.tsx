'use client';

import type { SearchQueryPatch } from '../../lib/parts-client';
import { PART_FAMILIES, type PartFamilyKey } from '../../shared/constants';
import type { PartSearchQuery, SearchFilterOptionsDto } from '../../shared/contracts/index';
import { SupplierMultiSelect } from './SupplierMultiSelect';

export interface SearchFiltersPanelProps {
  viewer: 'guest' | 'merchant';
  query: PartSearchQuery;
  options: SearchFilterOptionsDto;
  totalCount: number;
  onPatchQuery: (patch: SearchQueryPatch) => void;
  onResetFilters: () => void;
  onClose: () => void;
}

const SELECT_CLS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#C23B00] dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-100 dark:focus:border-[#FF8B00]';

function SelectField(props: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  options: Array<{ value: string; label: string }>;
  onChange: (next: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={props.id} className="block text-xs font-medium text-slate-600 dark:text-slate-300">
        {props.label}
      </label>
      <select id={props.id} value={props.value} onChange={(e) => props.onChange(e.target.value)} className={SELECT_CLS}>
        <option value="">{props.placeholder}</option>
        {props.options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function PriceRangeFields(props: { minPrice: string; maxPrice: string; onMin: (v: string) => void; onMax: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">السعر (د.ل)</span>
      <div className="flex items-center gap-2">
        <input type="number" step="0.001" min="0" value={props.minPrice} onChange={(e) => props.onMin(e.target.value)} placeholder="من 0.000" aria-label="الحد الأدنى للسعر" dir="ltr" className={SELECT_CLS} />
        <span className="text-slate-400">—</span>
        <input type="number" step="0.001" min="0" value={props.maxPrice} onChange={(e) => props.onMax(e.target.value)} placeholder="إلى 0.000" aria-label="الحد الأقصى للسعر" dir="ltr" className={SELECT_CLS} />
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">القطع بدون سعر لا تظهر عند تحديد نطاق.</p>
    </div>
  );
}

function FiltersHeader({ totalCount, onReset, onClose }: { totalCount: number; onReset: () => void; onClose: () => void }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">الفلاتر</h2>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onReset} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2a3038] dark:text-slate-200 dark:hover:bg-[#22272e]">
          مسح الفلاتر
        </button>
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 rounded-lg bg-[#C23B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950">
          <span>عرض</span>
          <span className="font-mono-digits" dir="ltr">{totalCount}</span>
          <span>قطعة</span>
        </button>
      </div>
    </div>
  );
}

export function SearchFiltersPanel(props: SearchFiltersPanelProps) {
  const { viewer, query, options, totalCount, onPatchQuery, onResetFilters, onClose } = props;

  return (
    <section aria-label="الفلاتر" className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <FiltersHeader totalCount={totalCount} onReset={onResetFilters} onClose={onClose} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SelectField id="filter-family" label="العائلة" value={query.family ?? ''} placeholder="كل العائلات" options={PART_FAMILIES.map((f) => ({ value: f.key, label: f.labelAr }))} onChange={(val) => onPatchQuery({ family: (val || undefined) as PartFamilyKey | undefined })} />
        <SelectField id="filter-model" label="موديل السيارة" value={query.model ?? ''} placeholder="كل الموديلات" options={options.models.map((m) => ({ value: m, label: m }))} onChange={(val) => onPatchQuery({ model: val || undefined })} />
        <SelectField id="filter-type" label="النوع" value={query.type ?? ''} placeholder="كل الأنواع" options={options.types.map((t) => ({ value: t, label: t }))} onChange={(val) => onPatchQuery({ type: val || undefined })} />
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">المورد</span>
          <SupplierMultiSelect suppliers={options.suppliers} selectedIds={query.supplier} onChange={(supplier) => onPatchQuery({ supplier })} />
        </div>
        <SelectField id="filter-file" label="الملف" value={query.file ?? ''} placeholder="كل الملفات" options={options.catalogs.map((c) => ({ value: c.id, label: c.originalFilename }))} onChange={(val) => onPatchQuery({ file: val || undefined })} />
        {viewer === 'merchant' ? (
          <PriceRangeFields minPrice={query.minPrice ?? ''} maxPrice={query.maxPrice ?? ''} onMin={(val) => onPatchQuery({ minPrice: val || undefined })} onMax={(val) => onPatchQuery({ maxPrice: val || undefined })} />
        ) : null}
      </div>
    </section>
  );
}
