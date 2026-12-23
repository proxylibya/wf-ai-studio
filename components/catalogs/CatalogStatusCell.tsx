'use client';

import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { METADATA_SOURCE_LABELS, type CatalogStatus, type MetadataSource } from '../../shared/constants';

const STATUS_META: Record<CatalogStatus, { label: string; cls: string }> = {
  uploaded: {
    label: 'تم الرفع',
    cls: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200',
  },
  processing: {
    label: 'جار المعالجة',
    cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200',
  },
  completed: {
    label: 'مكتمل',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200',
  },
  failed: {
    label: 'فشل',
    cls: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200',
  },
};

function StatusIcon({ status }: { status: CatalogStatus }) {
  switch (status) {
    case 'uploaded': return <Clock className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'processing': return <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />;
    case 'completed': return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'failed': return <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

function StatusNotes({
  status,
  errorText,
  supplierWarning,
  supplierSource,
}: {
  status: CatalogStatus;
  errorText: string | null;
  supplierWarning: string | null;
  supplierSource: MetadataSource | null;
}) {
  return (
    <>
      {status === 'failed' && errorText ? (
        <span className="block max-w-[230px] whitespace-normal break-words text-[11px] leading-snug text-red-700 dark:text-red-300">{errorText}</span>
      ) : null}
      {supplierWarning ? (
        <span className="block max-w-[230px] whitespace-normal break-words text-[11px] leading-snug text-amber-700 dark:text-amber-300">{supplierWarning}</span>
      ) : supplierSource ? (
        <span className="text-[11px] text-slate-500 dark:text-slate-400">المصدر: {METADATA_SOURCE_LABELS[supplierSource]}</span>
      ) : null}
    </>
  );
}

export function CatalogStatusCell({
  status,
  incompleteFlag,
  errorText,
  supplierWarning,
  supplierSource,
}: {
  status: CatalogStatus;
  incompleteFlag: boolean;
  errorText: string | null;
  supplierWarning?: string | null;
  supplierSource?: MetadataSource | null;
}) {
  const meta = STATUS_META[status];
  const warningLabel = supplierWarning ?? 'بيانات الصفحة الأولى غير مكتملة';
  return (
    <div className="inline-flex flex-col items-start gap-1">
      <div className="inline-flex items-center gap-2">
        <span title={errorText ?? undefined} className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${meta.cls}`}>
          <StatusIcon status={status} />
          <span>{meta.label}</span>
        </span>
        {incompleteFlag ? (
          <span title={warningLabel} aria-label={warningLabel}>
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <StatusNotes status={status} errorText={errorText} supplierWarning={supplierWarning ?? null} supplierSource={supplierSource ?? null} />
    </div>
  );
}
