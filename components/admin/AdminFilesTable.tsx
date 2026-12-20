'use client';

import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, Edit3, RefreshCw, Trash2 } from 'lucide-react';
import { useAdminTable } from '../../hooks/use-admin-table';
import {
  deleteAdminFileRequest,
  fetchAdminFiles,
  reprocessAdminFileRequest,
  updateAdminFileMetadataRequest,
} from '../../lib/admin-data-client';
import { formatCatalogDate, formatCatalogSize } from '../../lib/format-catalog';
import type { AdminCatalogItemDto, AdminUpdateCatalogMetadataRequest } from '../../shared/contracts/index';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { AdminFileMetadataDialog } from './AdminFileMetadataDialog';

const STATUS_AR: Record<AdminCatalogItemDto['status'], string> = {
  uploaded: 'مرفوع',
  processing: 'قيد المعالجة',
  completed: 'مكتمل',
  failed: 'فاشل',
};

function FileRowActions(props: {
  row: AdminCatalogItemDto;
  confirmId: string | null;
  busyId: string | null;
  onEditMeta: (row: AdminCatalogItemDto) => void;
  onReprocess: (row: AdminCatalogItemDto) => void;
  onAskDelete: (id: string | null) => void;
  onDelete: (row: AdminCatalogItemDto) => void;
}) {
  const { row, confirmId, busyId } = props;
  const busy = busyId === row.id;
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" disabled={busy || row.fileSizeBytes === 0} onClick={() => props.onEditMeta(row)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 disabled:opacity-50 dark:border-[#2e353e] dark:hover:bg-[#252b33]">
        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>مراجعة</span>
      </button>
      <button type="button" disabled={busy || row.status === 'processing' || row.fileSizeBytes === 0} onClick={() => props.onReprocess(row)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 disabled:opacity-50 dark:border-[#2e353e] dark:hover:bg-[#252b33]">
        <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
        <span>إعادة معالجة</span>
      </button>
      {confirmId === row.id ? (
        <>
          <button type="button" disabled={busy} onClick={() => props.onDelete(row)} className="inline-flex h-8 items-center rounded-md bg-red-600 px-2 text-xs font-semibold text-white">تأكيد الحذف</button>
          <button type="button" disabled={busy} onClick={() => props.onAskDelete(null)} className="inline-flex h-8 items-center rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 dark:border-[#2e353e] dark:hover:bg-[#252b33]">إلغاء</button>
        </>
      ) : (
        <button type="button" disabled={busy} onClick={() => props.onAskDelete(row.id)} className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 px-2 text-xs text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:text-red-400">
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>حذف</span>
        </button>
      )}
    </div>
  );
}

function SupplierMetaCell({ row }: { row: AdminCatalogItemDto }) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1">
        {row.firstPageMetadataIncomplete ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-label="بيانات ناقصة" /> : null}
        <span>{row.supplierName ?? 'غير محدد'}</span>
      </div>
      <div className="text-[11px] font-mono-digits text-slate-500 dark:text-slate-400" dir="ltr">
        {row.issuedAt ?? 'تاريخ غير محدد'}
      </div>
    </div>
  );
}

function buildFileColumns(actions: {
  confirmId: string | null;
  busyId: string | null;
  onEditMeta: (row: AdminCatalogItemDto) => void;
  onReprocess: (row: AdminCatalogItemDto) => void;
  onAskDelete: (id: string | null) => void;
  onDelete: (row: AdminCatalogItemDto) => void;
}): DataTableColumn<AdminCatalogItemDto>[] {
  return [
    { key: 'originalFilename', label: 'الملف', render: (r) => <span className="font-medium">{r.originalFilename}</span> },
    { key: 'ownerName', label: 'التاجر', render: (r) => <span>{r.ownerName}</span> },
    { key: 'supplierName', label: 'المورد / الإصدار', render: (r) => <SupplierMetaCell row={r} /> },
    { key: 'fileSizeBytes', label: 'الحجم', render: (r) => <span className="font-mono-digits text-xs">{formatCatalogSize(r.fileSizeBytes)}</span> },
    { key: 'partsCount', label: 'القطع', render: (r) => <span className="font-mono-digits">{r.partsCount}</span> },
    { key: 'status', label: 'الحالة', render: (r) => <span>{STATUS_AR[r.status]}</span> },
    { key: 'uploadedAt', label: 'تاريخ الرفع', render: (r) => <span className="font-mono-digits">{formatCatalogDate(r.uploadedAt)}</span> },
    { key: 'actions', label: 'الإجراءات', sortable: false, render: (r) => <FileRowActions row={r} {...actions} /> },
  ];
}

function useAdminFileActions(reload: () => Promise<void>) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [editingFile, setEditingFile] = useState<AdminCatalogItemDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSaveMeta = useCallback(async (catalogId: string, payload: AdminUpdateCatalogMetadataRequest): Promise<string | null> => {
    const res = await updateAdminFileMetadataRequest(catalogId, payload);
    if (!res.ok) return res.error.message;
    setBanner({ type: 'ok', text: `تم تحديث المورد (${res.data.supplierName}) وتاريخ الإصدار للملف بنجاح` });
    await reload();
    return null;
  }, [reload]);

  const handleReprocess = useCallback(async (row: AdminCatalogItemDto) => {
    setBusyId(row.id);
    const res = await reprocessAdminFileRequest(row.id);
    setBusyId(null);
    if (!res.ok) return setBanner({ type: 'err', text: res.error.message });
    setBanner({ type: 'ok', text: `تمت إعادة معالجة ${row.originalFilename} (${res.data.savedCount} قطعة)` });
    await reload();
  }, [reload]);

  const handleDelete = useCallback(async (row: AdminCatalogItemDto) => {
    setBusyId(row.id);
    const res = await deleteAdminFileRequest(row.id);
    setBusyId(null);
    setConfirmId(null);
    if (!res.ok) return setBanner({ type: 'err', text: res.error.message });
    setBanner({ type: 'ok', text: `تم حذف الملف ${row.originalFilename}` });
    await reload();
  }, [reload]);

  return { confirmId, setConfirmId, editingFile, setEditingFile, busyId, banner, handleSaveMeta, handleReprocess, handleDelete };
}

export function AdminFilesTable() {
  const t = useAdminTable<AdminCatalogItemDto>(fetchAdminFiles, 'uploadedAt');
  const actions = useAdminFileActions(t.reload);
  const columns = useMemo(
    () => buildFileColumns({ confirmId: actions.confirmId, busyId: actions.busyId, onEditMeta: actions.setEditingFile, onReprocess: (r) => void actions.handleReprocess(r), onAskDelete: actions.setConfirmId, onDelete: (r) => void actions.handleDelete(r) }),
    [actions],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">إدارة الملفات</h1>
      {actions.banner ? <div role="alert" className={`rounded-lg border px-4 py-2.5 text-sm ${actions.banner.type === 'err' ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300' : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'}`}>{actions.banner.text}</div> : null}
      {t.errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{t.errorMsg}</div> : null}
      <DataTable rows={t.items} rowKey={(r) => r.id} columns={columns} loading={t.loading} searchQuery={t.q} onSearchChange={t.setQ} searchPlaceholder="ابحث باسم الملف أو التاجر أو المورد..." sortKey={t.sort} sortDir={t.dir} onSortChange={t.handleSortChange} page={t.page} pageSize={t.pageSize} totalCount={t.totalCount} onPageChange={t.setPage} onPageSizeChange={t.handlePageSizeChange} emptyState={<p className="text-sm text-slate-500">لا توجد ملفات مطابقة.</p>} />
      {actions.editingFile ? <AdminFileMetadataDialog file={actions.editingFile} onClose={() => actions.setEditingFile(null)} onSave={actions.handleSaveMeta} /> : null}
    </div>
  );
}
