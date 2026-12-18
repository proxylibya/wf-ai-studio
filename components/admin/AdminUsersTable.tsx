'use client';

import { useCallback, useMemo, useState } from 'react';
import { Pencil, ShieldBan, ShieldCheck, Trash2 } from 'lucide-react';
import { useAdminTable } from '../../hooks/use-admin-table';
import {
  deleteAdminUserRequest,
  fetchAdminUsers,
  updateAdminUserRequest,
} from '../../lib/admin-data-client';
import { LIMITS } from '../../shared/constants';
import type { AdminUpdateUserRequest, AdminUserItemDto } from '../../shared/contracts/index';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { AdminUserEditDialog } from './AdminUserEditDialog';

interface UserActionHandlers {
  confirmDeleteId: string | null;
  busyId: string | null;
  onEdit: (u: AdminUserItemDto) => void;
  onToggleStatus: (u: AdminUserItemDto) => void;
  onConfirmDelete: (id: string | null) => void;
  onDelete: (id: string) => void;
}

function UserRowActions({ row, confirmDeleteId, busyId, onEdit, onToggleStatus, onConfirmDelete, onDelete }: { row: AdminUserItemDto } & UserActionHandlers) {
  if (row.deletedAt) return <span className="text-xs text-slate-400">محذوف منطقيا</span>;
  const busy = busyId === row.id;
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" disabled={busy} onClick={() => onEdit(row)} title="تعديل" className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 dark:border-[#2e353e] dark:hover:bg-[#252b33]">
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>تعديل</span>
      </button>
      <button type="button" disabled={busy} onClick={() => onToggleStatus(row)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 dark:border-[#2e353e] dark:hover:bg-[#252b33]">
        {row.status === 'blocked' ? <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <ShieldBan className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />}
        <span>{row.status === 'blocked' ? 'رفع الحظر' : 'حظر'}</span>
      </button>
      {confirmDeleteId === row.id ? (
        <>
          <button type="button" disabled={busy} onClick={() => onDelete(row.id)} className="inline-flex h-8 items-center rounded-md bg-red-600 px-2 text-xs font-semibold text-white">تأكيد الحذف</button>
          <button type="button" disabled={busy} onClick={() => onConfirmDelete(null)} className="inline-flex h-8 items-center rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 dark:border-[#2e353e] dark:hover:bg-[#252b33]">إلغاء</button>
        </>
      ) : (
        <button type="button" disabled={busy} onClick={() => onConfirmDelete(row.id)} title="حذف منطقي" className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 px-2 text-xs text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:text-red-400">
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>حذف</span>
        </button>
      )}
    </div>
  );
}

function buildUserColumns(actions: UserActionHandlers): DataTableColumn<AdminUserItemDto>[] {
  return [
    { key: 'fullName', label: 'الاسم', render: (r) => <span className="font-medium">{r.fullName}</span> },
    { key: 'phone', label: 'الهاتف', render: (r) => <span dir="ltr" className="font-mono-digits">{r.phone}</span> },
    { key: 'city', label: 'المدينة', render: (r) => <span>{r.city}</span> },
    { key: 'role', label: 'الدور', sortable: false, render: (r) => <span>{r.role === 'admin' ? 'إدارة' : 'تاجر'}</span> },
    {
      key: 'status',
      label: 'الحالة',
      render: (r) => (
        <span className={r.deletedAt ? 'text-slate-400' : r.status === 'blocked' ? 'font-medium text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}>
          {r.deletedAt ? 'محذوف' : r.status === 'blocked' ? 'محظور' : 'نشط'}
        </span>
      ),
    },
    {
      key: 'quota',
      label: 'الحصة (شهري/نشط)',
      sortable: false,
      render: (r) => <span className="font-mono-digits text-xs">{`${r.monthlyQuotaOverride ?? LIMITS.MONTHLY_UPLOADS} / ${r.activeQuotaOverride ?? LIMITS.ACTIVE_CATALOGS}`}</span>,
    },
    { key: 'actions', label: 'الإجراءات', sortable: false, render: (r) => <UserRowActions row={r} {...actions} /> },
  ];
}

function useAdminUserActions(reload: () => Promise<void>) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSave = useCallback(async (userId: string, payload: AdminUpdateUserRequest): Promise<string | null> => {
    const res = await updateAdminUserRequest(userId, payload);
    if (!res.ok) return res.error.message;
    setBanner({ type: 'ok', text: `تم تحديث بيانات ${res.data.fullName}` });
    await reload();
    return null;
  }, [reload]);

  const handleToggleStatus = useCallback(async (row: AdminUserItemDto) => {
    setBusyId(row.id);
    const nextStatus = row.status === 'blocked' ? 'active' : 'blocked';
    const res = await updateAdminUserRequest(row.id, { status: nextStatus });
    setBusyId(null);
    if (!res.ok) return setBanner({ type: 'err', text: res.error.message });
    setBanner({ type: 'ok', text: nextStatus === 'blocked' ? `تم حظر ${row.fullName}` : `تم تفعيل ${row.fullName}` });
    await reload();
  }, [reload]);

  const handleDelete = useCallback(async (userId: string) => {
    setBusyId(userId);
    const res = await deleteAdminUserRequest(userId);
    setBusyId(null);
    setConfirmDeleteId(null);
    if (!res.ok) return setBanner({ type: 'err', text: res.error.message });
    setBanner({ type: 'ok', text: `تم الحذف المنطقي للمستخدم ${res.data.fullName}` });
    await reload();
  }, [reload]);

  return { confirmDeleteId, setConfirmDeleteId, busyId, banner, handleSave, handleToggleStatus, handleDelete };
}

export function AdminUsersTable() {
  const t = useAdminTable<AdminUserItemDto>(fetchAdminUsers, 'createdAt');
  const [editing, setEditing] = useState<AdminUserItemDto | null>(null);
  const a = useAdminUserActions(t.reload);
  const columns = useMemo(
    () => buildUserColumns({ confirmDeleteId: a.confirmDeleteId, busyId: a.busyId, onEdit: setEditing, onToggleStatus: (u) => void a.handleToggleStatus(u), onConfirmDelete: a.setConfirmDeleteId, onDelete: (id) => void a.handleDelete(id) }),
    [a],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">إدارة المستخدمين</h1>
      {a.banner ? <div role="alert" className={`rounded-lg border px-4 py-2.5 text-sm ${a.banner.type === 'err' ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300' : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'}`}>{a.banner.text}</div> : null}
      {t.errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{t.errorMsg}</div> : null}
      <DataTable rows={t.items} rowKey={(r) => r.id} columns={columns} loading={t.loading} searchQuery={t.q} onSearchChange={t.setQ} searchPlaceholder="ابحث بالاسم أو الهاتف أو المدينة..." sortKey={t.sort} sortDir={t.dir} onSortChange={t.handleSortChange} page={t.page} pageSize={t.pageSize} totalCount={t.totalCount} onPageChange={t.setPage} onPageSizeChange={t.handlePageSizeChange} emptyState={<p className="text-sm text-slate-500">لا يوجد مستخدمون مطابقون.</p>} />
      {editing ? <AdminUserEditDialog user={editing} onClose={() => setEditing(null)} onSave={a.handleSave} /> : null}
    </div>
  );
}
