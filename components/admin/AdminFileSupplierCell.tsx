'use client';

import { AlertTriangle } from 'lucide-react';
import { METADATA_SOURCE_LABELS } from '../../shared/constants';
import type { AdminCatalogItemDto } from '../../shared/contracts/index';

export function AdminFileSupplierCell({ row }: { row: AdminCatalogItemDto }) {
  const supSource = row.supplierSource ? METADATA_SOURCE_LABELS[row.supplierSource] : null;
  const dateSource = row.issuedAtSource ? METADATA_SOURCE_LABELS[row.issuedAtSource] : null;
  return (
    <div className="max-w-[220px] space-y-0.5">
      <div className="flex items-center gap-1">
        {row.firstPageMetadataIncomplete ? (
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
            aria-label={row.supplierWarning ?? 'بيانات ناقصة'}
          />
        ) : null}
        <span className="truncate font-medium" title={row.supplierName ?? 'غير محدد'}>
          {row.supplierName ?? 'غير محدد'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-mono-digits" dir="ltr">{row.issuedAt ?? 'تاريخ غير محدد'}</span>
        {dateSource ? <span>({dateSource})</span> : null}
      </div>
      {supSource ? (
        <div className="text-[11px] text-slate-500 dark:text-slate-400">مصدر المورد: {supSource}</div>
      ) : null}
      {row.headerPhones && row.headerPhones.length > 0 ? (
        <div className="text-[11px] font-mono-digits text-slate-600 dark:text-slate-300" dir="ltr">
          {row.headerPhones.slice(0, 2).join(' · ')}
        </div>
      ) : null}
      {row.supplierWarning ? (
        <p className="whitespace-normal break-words text-[11px] leading-snug text-amber-700 dark:text-amber-300">
          {row.supplierWarning}
        </p>
      ) : null}
    </div>
  );
}
