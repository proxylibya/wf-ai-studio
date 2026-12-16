'use client';

import { useEffect, useState } from 'react';
import { fetchPublicCatalogs } from '../lib/parts-client';
import type { PublicCatalogItemDto } from '../shared/contracts/index';

export function usePublicCatalogs() {
  const [items, setItems] = useState<PublicCatalogItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPublicCatalogs()
      .then((res) => {
        if (!active) return;
        if (res.ok) setItems(res.data.items);
        else setError(res.error.message);
      })
      .catch(() => {
        if (active) setError('تعذر تحميل قائمة الكتالوجات');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { items, loading, error };
}
