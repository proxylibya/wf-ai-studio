'use client';

import { useCallback, useMemo, useState } from 'react';
import { GitMerge } from 'lucide-react';
import { useAdminTable } from '../../hooks/use-admin-table';
import {
  fetchAdminSuppliers,
  mergeAdminSuppliersRequest,
} from '../../lib/admin-data-client';
import { formatCatalogDate } from '../../lib/format-catalog';
import type { AdminSupplierItemDto } from '../../shared/contracts/index';
import { DataTable, type DataTableColumn } from '../ui/DataTable';

function MergeSupplierPanel({
  source,
  targets,
  targetId,
  merging,
  onTargetChange,
  onCancel,
  onConfirm,
}: {
  source: AdminSupplierItemDto;
  targets: AdminSupplierItemDto[];
  targetId: string;
  merging: boolean;
  onTargetChange: (id: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">دمج «{source.name}» في المورد:</span>
      <select value={targetId} onChange={(e) => onTargetChange(e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-[#2e353e] dark:bg-[#131619]">
        <option value="">اختر المورد الهدف</option>
        {targets.map((sup) => <option key={sup.id} value={sup.id}>{sup.name}</option>)}
      </select>
      <button type="button" disabled={!targetId || merging} onClick={onConfirm} className="h-9 rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white hover:bg-[#a83300] disabled:opacity-50 dark:bg-[#D9480F]">
        {merging ? 'جار الدمج...' : 'تأكيد الدمج'}
      </button>
      <button type="button" onClick={onCancel} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-[#2e353e] dark:bg-[#1b1f24]">إلغاء</button>
    </div>
  );
}

function buildSupplierColumns(onPickSource: (s: AdminSupplierItemDto) => void): DataTableColumn<AdminSupplierItemDto>[] {
  return [
    { key: 'name', label: 'المورد', render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'catalogsCount', label: 'الكتالوجات', render: (r) => <span className="font-mono-digits">{r.catalogsCount}</span> },
    { key: 'partsCount', label: 'القطع', render: (r) => <span className="font-mono-digits">{r.partsCount}</span> },
    { key: 'status', label: 'الحالة', sortable: false, render: (r) => <span>{r.mergedIntoId ? 'مدموج' : 'نشط'}</span> },
    { key: 'createdAt', label: 'التاريخ', render: (r) => <span className="font-mono-digits">{formatCatalogDate(r.createdAt)}</span> },
    {
      key: 'actions',
      label: 'دمج',
      sortable: false,
      render: (r) => r.mergedIntoId ? <span className="text-xs text-slate-400">—</span> : (
        <button type="button" onClick={() => onPickSource(r)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs hover:bg-slate-100 dark:border-[#2e353e] dark:hover:bg-[#252b33]">
          <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
          <span>دمج</span>
        </button>
      ),
    },
  ];
}

export function AdminSuppliersTable() {
  const t = useAdminTable<AdminSupplierItemDto>(fetchAdminSuppliers, 'createdAt');
  const [source, setSource] = useState<AdminSupplierItemDto | null>(null);
  const [targetId, setTargetId] = useState('');
  const [merging, setMerging] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeTargets = useMemo(
    () => t.items.filter((s) => s.mergedIntoId === null && s.id !== source?.id),
    [t.items, source],
  );

  const handleConfirmMerge = useCallback(async () => {
    if (!source || !targetId) return;
    setMerging(true);
    const res = await mergeAdminSuppliersRequest({ sourceSupplierId: source.id, targetSupplierId: targetId });
    setMerging(false);
    if (!res.ok) return setBanner({ type: 'err', text: res.error.message });
    setBanner({ type: 'ok', text: `تم دمج المورد ${source.name} بنجاح` });
    setSource(null);
    setTargetId('');
    await t.reload();
  }, [source, targetId, t]);

  const columns = useMemo(
    () => buildSupplierColumns((s) => { setSource(s); setTargetId(''); }),
    [],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">إدارة الموردين</h1>
      {banner ? <div role="alert" className={`rounded-lg border px-4 py-2.5 text-sm ${banner.type === 'err' ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300' : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'}`}>{banner.text}</div> : null}
      {source ? <MergeSupplierPanel source={source} targets={activeTargets} targetId={targetId} merging={merging} onTargetChange={setTargetId} onCancel={() => setSource(null)} onConfirm={() => void handleConfirmMerge()} /> : null}
      {t.errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{t.errorMsg}</div> : null}
      <DataTable rows={t.items} rowKey={(r) => r.id} columns={columns} loading={t.loading} searchQuery={t.q} onSearchChange={t.setQ} searchPlaceholder="ابحث باسم المورد..." sortKey={t.sort} sortDir={t.dir} onSortChange={t.handleSortChange} page={t.page} pageSize={t.pageSize} totalCount={t.totalCount} onPageChange={t.setPage} onPageSizeChange={t.handlePageSizeChange} emptyState={<p className="text-sm text-slate-500">لا يوجد موردون بعد.</p>} />
    </div>
  );
}
