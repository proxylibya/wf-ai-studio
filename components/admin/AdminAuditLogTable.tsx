'use client';

import { useMemo } from 'react';
import { useAdminTable } from '../../hooks/use-admin-table';
import { fetchAdminAuditLogs } from '../../lib/admin-client';
import { formatTripoliDate } from '../../lib/format-catalog';
import type { AdminAuditLogItemDto } from '../../shared/contracts/index';
import { DataTable, type DataTableColumn } from '../ui/DataTable';

function buildAuditColumns(): DataTableColumn<AdminAuditLogItemDto>[] {
  return [
    { key: 'actorName', label: 'المنفذ', sortable: false, render: (r) => <span className="font-medium">{r.actorName}</span> },
    { key: 'action', label: 'العملية', render: (r) => <span className="font-mono-digits text-xs">{r.action}</span> },
    { key: 'targetType', label: 'الهدف', render: (r) => <span>{r.targetType}</span> },
    {
      key: 'detail',
      label: 'التفاصيل',
      sortable: false,
      render: (r) => (
        <span className="block max-w-md whitespace-normal text-slate-700 dark:text-slate-300">
          {r.detail?.summary ?? r.targetId}
        </span>
      ),
    },
    { key: 'createdAt', label: 'الوقت', render: (r) => <span className="font-mono-digits">{formatTripoliDate(r.createdAt)}</span> },
  ];
}

export function AdminAuditLogTable() {
  const t = useAdminTable<AdminAuditLogItemDto>(fetchAdminAuditLogs, 'createdAt');
  const columns = useMemo(() => buildAuditColumns(), []);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">سجل النشاط</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">سجل إلحاقي غير قابل للتعديل أو الحذف لكل عمليات الإدارة.</p>
      </div>
      {t.errorMsg ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {t.errorMsg}
        </div>
      ) : null}
      <DataTable rows={t.items} rowKey={(r) => r.id} columns={columns} loading={t.loading} searchQuery={t.q} onSearchChange={t.setQ} searchPlaceholder="ابحث في سجل النشاط..." sortKey={t.sort} sortDir={t.dir} onSortChange={t.handleSortChange} page={t.page} pageSize={t.pageSize} totalCount={t.totalCount} onPageChange={t.setPage} onPageSizeChange={t.handlePageSizeChange} emptyState={<p className="text-sm text-slate-500">لا توجد عمليات مسجلة بعد.</p>} />
    </div>
  );
}
