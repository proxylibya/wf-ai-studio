'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface SupplierOption {
  id: string;
  name: string;
}

export interface SupplierMultiSelectProps {
  suppliers: SupplierOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
}

function SupplierOptionsList({
  suppliers,
  selectedIds,
  onToggle,
}: {
  suppliers: SupplierOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  if (suppliers.length === 0) {
    return <p className="px-2 py-1.5 text-xs text-slate-500 dark:text-slate-400">لا يوجد موردون متاحون</p>;
  }
  return (
    <>
      {suppliers.map((sup) => (
        <label
          key={sup.id}
          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#22272e]"
        >
          <input
            type="checkbox"
            checked={selectedIds.includes(sup.id)}
            onChange={() => onToggle(sup.id)}
            className="h-4 w-4 accent-[#C23B00]"
          />
          <span className="truncate">{sup.name}</span>
        </label>
      ))}
    </>
  );
}

export function SupplierMultiSelect({ suppliers, selectedIds, onChange }: SupplierMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const toggleSupplier = (id: string) =>
    onChange(selectedIds.includes(id) ? selectedIds.filter((i) => i !== id) : [...selectedIds, id]);
  const label = selectedIds.length === 0 ? 'كل الموردين' : `تم اختيار ${selectedIds.length} مورد`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="فلترة حسب المورد"
        className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 hover:border-slate-300 dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-100"
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </button>
      {open ? (
        <div className="absolute start-0 z-20 mt-1 max-h-56 w-full min-w-[210px] overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-lg dark:border-[#2a3038] dark:bg-[#1b1f24]">
          <SupplierOptionsList suppliers={suppliers} selectedIds={selectedIds} onToggle={toggleSupplier} />
        </div>
      ) : null}
    </div>
  );
}
