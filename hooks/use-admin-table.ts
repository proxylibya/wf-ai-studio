'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PageSizeOption } from '../shared/constants';
import type { AdminListQuery, ApiResponse } from '../shared/contracts/index';

interface PagedPayload<T> {
  items: T[];
  totalCount: number;
}

function useTableQueryState(defaultSort: string) {
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(20);
  const [sort, setSort] = useState(defaultSort);
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedQ(q); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const handleSortChange = (key: string) => {
    if (sort === key) setDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    else { setSort(key); setDir('desc'); }
    setPage(1);
  };

  const handlePageSizeChange = (next: PageSizeOption) => { setPageSize(next); setPage(1); };

  return { q, setQ, debouncedQ, page, setPage, pageSize, handlePageSizeChange, sort, dir, handleSortChange };
}

export function useAdminTable<T, R extends PagedPayload<T> = PagedPayload<T>>(
  fetcher: (query: AdminListQuery) => Promise<ApiResponse<R>>,
  defaultSort = 'createdAt',
) {
  const qs = useTableQueryState(defaultSort);
  const [data, setData] = useState<R | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    void fetcher({ q: qs.debouncedQ, page: qs.page, pageSize: qs.pageSize, sort: qs.sort, dir: qs.dir })
      .then((res) => {
        if (!active) return;
        if (res.ok) { setData(res.data); setErrorMsg(null); }
        else setErrorMsg(res.error.message);
      })
      .catch(() => { if (active) setErrorMsg('تعذر تحميل البيانات من الخادم'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetcher, qs.debouncedQ, qs.page, qs.pageSize, qs.sort, qs.dir, refreshTick]);

  const reload = useCallback(async () => { setRefreshTick((n) => n + 1); }, []);

  return {
    data, items: data?.items ?? [], totalCount: data?.totalCount ?? 0, loading, errorMsg,
    q: qs.q, setQ: qs.setQ, page: qs.page, setPage: qs.setPage, pageSize: qs.pageSize,
    handlePageSizeChange: qs.handlePageSizeChange, sort: qs.sort, dir: qs.dir, handleSortChange: qs.handleSortChange, reload,
  };
}
