'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { filterAndSortCatalogRows, formatCatalogDate } from '../../lib/format-catalog';
import type { PageSizeOption } from '../../shared/constants';
import type { PublicCatalogItemDto } from '../../shared/contracts/index';
import { DataTable, type DataTableColumn } from '../ui/DataTable';

export interface PublicCatalogsTableProps {
  items: PublicCatalogItemDto[];
  loading: boolean;
}

type CatalogSortKey = 'originalFilename' | 'supplierName' | 'issuedAt' | 'partsCount' | 'uploadedAt';

function buildColumns(): DataTableColumn<PublicCatalogItemDto>[] {
  return [
    {
      key: 'originalFilename',
      label: 'الملف',
      widthClass: 'md:w-[30%]',
      render: (row) => (
        <Link href={`/search?file=${row.id}`} title={row.originalFilename} className="block max-w-[260px] truncate font-medium text-slate-900 hover:text-[#C23B00] hover:underline dark:text-slate-100 dark:hover:text-[#FF8B00]">
          {row.originalFilename}
        </Link>
      ),
    },
    { key: 'supplierName', label: 'المورد', widthClass: 'md:w-[24%]', render: (row) => <span title={row.supplierName ?? undefined} className="block max-w-[200px] truncate text-slate-600 dark:text-slate-300">{row.supplierName ?? '—'}</span> },
    { key: 'issuedAt', label: 'تاريخ الإصدار', widthClass: 'md:w-[14%]', hideBelowBreakpoint: 'md', render: (row) => <span className="font-mono-digits text-slate-600 dark:text-slate-300" dir="ltr">{row.issuedAt ? formatCatalogDate(row.issuedAt) : '—'}</span> },
    { key: 'partsCount', label: 'عدد القطع', widthClass: 'md:w-[11%]', render: (row) => <span className="font-mono-digits font-semibold">{row.partsCount}</span> },
    { key: 'uploadedAt', label: 'تاريخ الرفع', widthClass: 'md:w-[14%]', hideBelowBreakpoint: 'sm', render: (row) => <span className="font-mono-digits text-slate-600 dark:text-slate-300" dir="ltr">{formatCatalogDate(row.uploadedAt)}</span> },
    {
      key: 'view',
      label: '',
      sortable: false,
      align: 'center',
      widthClass: 'md:w-[7%]',
      render: (row) => (
        <Link href={`/search?file=${row.id}`} aria-label={`فتح قطع ${row.originalFilename}`} title="عرض القطع" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-[#C23B00] dark:text-slate-300 dark:hover:bg-[#22272e] dark:hover:text-[#FF8B00]">
          <Eye className="h-4 w-4" aria-hidden="true" />
        </Link>
      ),
    },
  ];
}

export function PublicCatalogsTable({ items, loading }: PublicCatalogsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<CatalogSortKey>('uploadedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(20);

  const filtered = useMemo(() => filterAndSortCatalogRows(items, searchQuery, sortKey, sortDir), [items, searchQuery, sortKey, sortDir]);
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <DataTable
      rows={pageRows}
      rowKey={(row) => row.id}
      columns={buildColumns()}
      loading={loading}
      tableLayout="fixed"
      searchQuery={searchQuery}
      onSearchChange={(val) => { setSearchQuery(val); setPage(1); }}
      searchPlaceholder="ابحث باسم الملف أو المورد..."
      sortKey={sortKey}
      sortDir={sortDir}
      onSortChange={(key) => { const next = key as CatalogSortKey; if (sortKey === next) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setSortKey(next); setSortDir('desc'); } }}
      page={page}
      pageSize={pageSize}
      totalCount={filtered.length}
      onPageChange={setPage}
      onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
      emptyState={<p className="text-sm text-slate-600 dark:text-slate-400">لا توجد كتالوجات مكتملة متاحة للعرض حاليا.</p>}
    />
  );
}
