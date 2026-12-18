'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { LIBYAN_CITIES } from '../../shared/constants';

export interface CitySelectProps {
  id: string;
  value: string;
  onChange: (city: string) => void;
  disabled?: boolean;
}

function useOutsideClose(ref: React.RefObject<HTMLDivElement | null>, open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [ref, open, onClose]);
}

function CityOptionRow({ city, selected, onSelect }: { city: string; selected: boolean; onSelect: (c: string) => void }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => onSelect(city)}
      className="flex w-full items-center justify-between px-3 py-2 text-start text-sm text-slate-800 hover:bg-orange-50/80 dark:text-slate-100 dark:hover:bg-[#2a3038]"
    >
      <span>{city}</span>
      {selected ? <Check className="h-4 w-4 text-[#C23B00] dark:text-[#FF8B00]" aria-hidden="true" /> : null}
    </button>
  );
}

function CityDropdown(props: {
  query: string;
  onQueryChange: (val: string) => void;
  cities: readonly string[];
  selectedCity: string;
  onSelect: (city: string) => void;
}) {
  return (
    <div className="absolute z-30 mt-1.5 w-full rounded-lg border border-slate-200 bg-white shadow-lg dark:border-[#323943] dark:bg-[#1b1f24]">
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-[#2a3038]">
        <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <input
          type="text"
          value={props.query}
          onChange={(e) => props.onQueryChange(e.target.value)}
          placeholder="ابحث عن المدينة..."
          autoFocus
          className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
        />
      </div>
      <div role="listbox" className="max-h-52 overflow-y-auto py-1">
        {props.cities.length === 0 ? (
          <p className="px-3 py-2.5 text-center text-xs text-slate-500 dark:text-slate-400">لا توجد مدينة مطابقة</p>
        ) : (
          props.cities.map((c) => <CityOptionRow key={c} city={c} selected={c === props.selectedCity} onSelect={props.onSelect} />)
        )}
      </div>
    </div>
  );
}

export function CitySelect({ id, value, onChange, disabled = false }: CitySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const filteredCities = useMemo(() => {
    const trimmed = query.trim();
    return trimmed ? LIBYAN_CITIES.filter((c) => c.includes(trimmed)) : LIBYAN_CITIES;
  }, [query]);

  useOutsideClose(rootRef, open, () => setOpen(false));

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-11 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-400 focus:border-[#C23B00] focus:outline-none dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100"
      >
        <span className={value ? '' : 'text-slate-400 dark:text-slate-500'}>{value || 'اختر المدينة'}</span>
        <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
      </button>
      {open ? (
        <CityDropdown query={query} onQueryChange={setQuery} cities={filteredCities} selectedCity={value} onSelect={(city) => { onChange(city); setOpen(false); setQuery(''); }} />
      ) : null}
    </div>
  );
}
