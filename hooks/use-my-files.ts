'use client';

import { useCallback, useEffect, useState } from 'react';
import { deleteMyCatalog, fetchMyCatalogs, retryMyCatalogUpload } from '../lib/catalog-client';
import type { CatalogItemDto } from '../shared/contracts/index';

async function fetchInitialFiles(
  setters: {
    setLoading: (v: boolean) => void;
    setAuthRequired: (v: boolean) => void;
    setErrorMsg: (v: string | null) => void;
    setItems: (v: CatalogItemDto[]) => void;
  },
): Promise<void> {
  setters.setLoading(true);
  try {
    const res = await fetchMyCatalogs();
    if (!res.ok) {
      if (res.error.code === 'UNAUTHORIZED') setters.setAuthRequired(true);
      else setters.setErrorMsg(res.error.message);
      return;
    }
    setters.setItems(res.data.items);
  } catch {
    setters.setErrorMsg('تعذر تحميل قائمة الملفات');
  } finally {
    setters.setLoading(false);
  }
}

function useActiveJobPolling(active: boolean, setItems: (v: CatalogItemDto[]) => void): void {
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      void fetchMyCatalogs()
        .then((res) => { if (res.ok) setItems(res.data.items); })
        .catch(() => undefined);
    }, 3000);
    return () => clearInterval(timer);
  }, [active, setItems]);
}

export function useMyFiles() {
  const [items, setItems] = useState<CatalogItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    await fetchInitialFiles({ setLoading, setAuthRequired, setErrorMsg, setItems });
  }, []);

  const hasActiveJobs = items.some((item) => item.status === 'uploaded' || item.status === 'processing');
  useActiveJobPolling(hasActiveJobs && !authRequired, setItems);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  async function handleDelete(id: string) {
    setBusyId(id); setErrorMsg(null); setBannerMsg(null);
    const res = await deleteMyCatalog(id);
    if (!res.ok) setErrorMsg(res.error.message);
    else { setItems((prev) => prev.filter((item) => item.id !== id)); setBannerMsg('تم حذف الملف بنجاح'); }
    setBusyId(null);
  }

  async function handleRetry(id: string) {
    setBusyId(id); setErrorMsg(null); setBannerMsg(null);
    const res = await retryMyCatalogUpload(id);
    if (!res.ok) setErrorMsg(res.error.message);
    else { setItems((prev) => prev.map((item) => (item.id === id ? res.data.catalog : item))); setBannerMsg('تمت جدولة إعادة المعالجة بنجاح'); }
    setBusyId(null);
  }

  return { items, loading, authRequired, busyId, bannerMsg, errorMsg, handleDelete, handleRetry };
}
