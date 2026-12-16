'use client';

import Link from 'next/link';
import { Eye, RotateCw, Trash2 } from 'lucide-react';
import type { CatalogItemDto } from '../../shared/contracts/index';

function DeleteActionButton({
  filename,
  busy,
  confirming,
  onStartConfirm,
  onCancelConfirm,
  onDelete,
}: {
  filename: string;
  busy: boolean;
  confirming: boolean;
  onStartConfirm: () => void;
  onCancelConfirm: () => void;
  onDelete: () => void;
}) {
  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1">
        <button type="button" disabled={busy} onClick={onDelete} className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700">تأكيد</button>
        <button type="button" onClick={onCancelConfirm} className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 dark:border-slate-600 dark:text-slate-300">إلغاء</button>
      </div>
    );
  }
  return (
    <button type="button" disabled={busy} onClick={onStartConfirm} aria-label={`حذف: ${filename}`} className="rounded p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/40">
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function MyFilesRowActions(props: {
  row: CatalogItemDto;
  busy: boolean;
  confirming: boolean;
  onStartConfirm: () => void;
  onCancelConfirm: () => void;
  onDelete: () => void;
  onRetry: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <Link href={`/search?file=${props.row.id}`} aria-label={`عرض القطع: ${props.row.originalFilename}`} className="rounded p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#252b33]">
        <Eye className="h-4 w-4" aria-hidden="true" />
      </Link>
      {props.row.status === 'failed' ? (
        <button type="button" disabled={props.busy} onClick={props.onRetry} aria-label={`إعادة محاولة: ${props.row.originalFilename}`} className="rounded p-1.5 text-amber-700 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-400 dark:hover:bg-amber-950/40">
          <RotateCw className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
      <DeleteActionButton filename={props.row.originalFilename} busy={props.busy} confirming={props.confirming} onStartConfirm={props.onStartConfirm} onCancelConfirm={props.onCancelConfirm} onDelete={props.onDelete} />
    </div>
  );
}
