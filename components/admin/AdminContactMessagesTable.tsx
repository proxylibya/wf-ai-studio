'use client';

import { useMemo } from 'react';
import { useAdminTable } from '../../hooks/use-admin-table';
import { fetchAdminContactMessages } from '../../lib/admin-client';
import { formatTripoliDate } from '../../lib/format-catalog';
import type { AdminContactMessageItemDto } from '../../shared/contracts/index';
import { DataTable, type DataTableColumn } from '../ui/DataTable';

function buildContactColumns(): DataTableColumn<AdminContactMessageItemDto>[] {
  return [
    { key: 'name', label: 'الاسم', render: (r) => <span className="font-medium">{r.name}</span> },
    {
      key: 'phone',
      label: 'الهاتف',
      render: (r) => <span className="font-mono-digits text-slate-700 dark:text-slate-300" dir="ltr">{r.phone}</span>,
    },
    {
      key: 'body',
      label: 'نص الرسالة',
      sortable: false,
      render: (r) => <span className="block max-w-md whitespace-normal text-slate-700 dark:text-slate-300">{r.body}</span>,
    },
    { key: 'createdAt', label: 'التاريخ', render: (r) => <span className="font-mono-digits">{formatTripoliDate(r.createdAt)}</span> },
  ];
}

export function AdminContactMessagesTable() {
  const t = useAdminTable<AdminContactMessageItemDto>(fetchAdminContactMessages, 'createdAt');
  const columns = useMemo(() => buildContactColumns(), []);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">رسائل التواصل</h1>
      {t.errorMsg ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {t.errorMsg}
        </div>
      ) : null}
      <DataTable rows={t.items} rowKey={(r) => r.id} columns={columns} loading={t.loading} searchQuery={t.q} onSearchChange={t.setQ} searchPlaceholder="ابحث بالاسم أو الهاتف أو نص الرسالة..." sortKey={t.sort} sortDir={t.dir} onSortChange={t.handleSortChange} page={t.page} pageSize={t.pageSize} totalCount={t.totalCount} onPageChange={t.setPage} onPageSizeChange={t.handlePageSizeChange} emptyState={<p className="text-sm text-slate-500">لا توجد رسائل تواصل حتى الآن.</p>} />
    </div>
  );
}
