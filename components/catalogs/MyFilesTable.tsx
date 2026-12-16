'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { formatCatalogDate, formatCatalogSize } from '../../lib/format-catalog';
import type { PageSizeOption } from '../../shared/constants';
import type { CatalogItemDto } from '../../shared/contracts/index';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { CatalogStatusCell } from './CatalogStatusCell';
import { MyFilesRowActions } from './MyFilesRowActions';

export interface MyFilesTableProps {
  items: CatalogItemDto[];
  loading: boolean;
  busyId: string | null;
  onDelete: (id: string) => void;
  onRetry: (id: string) => void;
}

type SortKey = 'originalFilename' | 'supplierName' | 'status' | 'partsCount' | 'fileSizeBytes' | 'uploadedAt';

function sortItems(items: CatalogItemDto[], key: SortKey, dir: 'asc' | 'desc'): CatalogItemDto[] {
  const factor = dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const valA = a[key] ?? '';
    const valB = b[key] ?? '';
    if (typeof valA === 'number' && typeof valB === 'number') return (valA - valB) * factor;
    return String(valA).localeCompare(String(valB), 'ar') * factor;
  });
}

function buildColumns(opts: {
  busyId: string | null;
  confirmDeleteId: string | null;
  setConfirmDeleteId: (id: string | null) => void;
  onDelete: (id: string) => void;
  onRetry: (id: string) => void;
}): DataTableColumn<CatalogItemDto>[] {
  return [
    { key: 'originalFilename', label: 'الملف', render: (row) => <Link href={`/search?file=${row.id}`} className="font-medium text-slate-900 hover:text-[#C23B00] hover:underline dark:text-slate-100 dark:hover:text-[#FF8B00]">{row.originalFilename}</Link> },
    { key: 'supplierName', label: 'المورد', render: (row) => <span className="text-slate-600 dark:text-slate-400">{row.supplierName ?? '—'}</span> },
    { key: 'status', label: 'الحالة', render: (row) => <CatalogStatusCell status={row.status} incompleteFlag={row.firstPageMetadataIncomplete} errorText={row.processingError} /> },
    { key: 'partsCount', label: 'القطع', render: (row) => <span className="font-mono-digits">{row.partsCount}</span> },
    { key: 'fileSizeBytes', label: 'الحجم', render: (row) => <span className="font-mono-digits" dir="ltr">{formatCatalogSize(row.fileSizeBytes)}</span> },
    { key: 'uploadedAt', label: 'تاريخ الرفع', render: (row) => <span className="font-mono-digits" dir="ltr">{formatCatalogDate(row.uploadedAt)}</span> },
    {
      key: 'actions', label: 'إجراءات', sortable: false, align: 'center',
      render: (row) => <MyFilesRowActions row={row} busy={opts.busyId === row.id} confirming={opts.confirmDeleteId === row.id} onStartConfirm={() => opts.setConfirmDeleteId(row.id)} onCancelConfirm={() => opts.setConfirmDeleteId(null)} onDelete={() => { opts.setConfirmDeleteId(null); opts.onDelete(row.id); }} onRetry={() => opts.onRetry(row.id)} />,
    },
  ];
}

export function MyFilesTable({ items, loading, busyId, onDelete, onRetry }: MyFilesTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('uploadedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(20);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = q ? items.filter((item) => item.originalFilename.toLowerCase().includes(q) || (item.supplierName ?? '').toLowerCase().includes(q)) : items;
    return sortItems(matched, sortKey, sortDir);
  }, [items, searchQuery, sortKey, sortDir]);

  const columns = buildColumns({ busyId, confirmDeleteId, setConfirmDeleteId, onDelete, onRetry });
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <DataTable
      rows={pageRows} rowKey={(row) => row.id} columns={columns} loading={loading}
      searchQuery={searchQuery} onSearchChange={(val) => { setSearchQuery(val); setPage(1); }} searchPlaceholder="ابحث باسم الملف أو المورد..."
      sortKey={sortKey} sortDir={sortDir}
      onSortChange={(key) => { const k = key as SortKey; if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setSortKey(k); setSortDir('desc'); } }}
      page={page} pageSize={pageSize} totalCount={filtered.length} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
      emptyState={
        <div className="space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">لا توجد ملفات مرفوعة حتى الآن.</p>
          <Link href="/upload" className="inline-flex items-center rounded-lg bg-[#C23B00] px-4 py-2 text-sm font-semibold text-white hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950">رفع كتالوج</Link>
        </div>
      }
    />
  );
}
