'use client';

import { useCallback, useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useAdminTable } from '../../hooks/use-admin-table';
import {
  createAdminPartRequest,
  fetchAdminParts,
  updateAdminPartRequest,
} from '../../lib/admin-data-client';
import type {
  AdminPartItemDto,
  AdminPartPayload,
  AdminPartsListResponse,
} from '../../shared/contracts/index';
import { PriceCell } from '../parts/PriceCell';
import { BidiCodeText } from '../ui/BidiCodeText';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { AdminPartFormDialog } from './AdminPartFormDialog';

function buildPartColumns(onEdit: (part: AdminPartItemDto) => void): DataTableColumn<AdminPartItemDto>[] {
  return [
    { key: 'itemNumber', label: 'رقم الصنف', render: (r) => <span className="font-mono-digits font-medium" dir="ltr">{r.itemNumber || '—'}</span> },
    { key: 'itemName', label: 'اسم الصنف', render: (r) => <BidiCodeText text={r.itemName} className="font-medium" /> },
    { key: 'carModel', label: 'الموديل', render: (r) => <BidiCodeText text={r.carModel ?? '—'} /> },
    { key: 'originalNumber', label: 'الرقم الأصلي', render: (r) => <span className="font-mono-digits" dir="ltr">{r.originalNumber || '—'}</span> },
    { key: 'type', label: 'النوع', sortable: false, render: (r) => <BidiCodeText text={r.type || '—'} /> },
    { key: 'supplierName', label: 'المورد', render: (r) => <span>{r.supplierName}</span> },
    {
      key: 'pricePrimary',
      label: 'السعر (د.ل)',
      render: (r) => <PriceCell pricePrimary={r.pricePrimary} priceSecondaryAmount={r.priceSecondaryAmount} priceSecondaryLabel={r.priceSecondaryLabel} />,
    },
    {
      key: 'actions',
      label: 'تعديل',
      sortable: false,
      render: (r) => (
        <button type="button" onClick={() => onEdit(r)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 dark:border-[#2e353e] dark:hover:bg-[#252b33]">
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>تعديل</span>
        </button>
      ),
    },
  ];
}

export function AdminPartsTable() {
  const t = useAdminTable<AdminPartItemDto, AdminPartsListResponse>(fetchAdminParts, 'createdAt');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPartItemDto | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const handleSave = useCallback(async (payload: AdminPartPayload, existingId: string | null): Promise<string | null> => {
    const res = existingId ? await updateAdminPartRequest(existingId, payload) : await createAdminPartRequest(payload);
    if (!res.ok) return res.error.message;
    setBanner(existingId ? `تم تعديل القطعة ${res.data.itemName}` : `تمت إضافة القطعة ${res.data.itemName}`);
    await t.reload();
    return null;
  }, [t]);

  const columns = useMemo(() => buildPartColumns((p) => { setEditing(p); setDialogOpen(true); }), []);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">إدارة القطع</h1>
        <button type="button" onClick={() => { setEditing(null); setDialogOpen(true); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white hover:bg-[#a83300] dark:bg-[#D9480F]">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>إضافة قطعة يدوية</span>
        </button>
      </div>
      {banner ? <div role="alert" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">{banner}</div> : null}
      {t.errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{t.errorMsg}</div> : null}
      <DataTable rows={t.items} rowKey={(r) => r.id} columns={columns} loading={t.loading} searchQuery={t.q} onSearchChange={t.setQ} searchPlaceholder="ابحث برقم الصنف أو الاسم أو المورد..." sortKey={t.sort} sortDir={t.dir} onSortChange={t.handleSortChange} page={t.page} pageSize={t.pageSize} totalCount={t.totalCount} onPageChange={t.setPage} onPageSizeChange={t.handlePageSizeChange} emptyState={<p className="text-sm text-slate-500">لا توجد قطع مسجلة بعد.</p>} />
      {dialogOpen ? <AdminPartFormDialog part={editing} suppliers={t.data?.suppliers ?? []} catalogs={t.data?.catalogs ?? []} onClose={() => setDialogOpen(false)} onSave={handleSave} /> : null}
    </div>
  );
}
