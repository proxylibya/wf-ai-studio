'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  fetchPartsSearch,
  parseSearchQueryFromUrl,
  serializeSearchQuery,
} from '../lib/parts-client';
import type { PartSearchQuery, PartsSearchResponse } from '../shared/contracts/index';

interface SearchFetchState {
  resolvedKey: string | null;
  data: PartsSearchResponse | null;
  error: string | null;
}

export function usePartsSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const paramsText = useSearchParams().toString();
  const query = useMemo(() => parseSearchQueryFromUrl(new URLSearchParams(paramsText)), [paramsText]);
  const [state, setState] = useState<SearchFetchState>({ resolvedKey: null, data: null, error: null });

  useEffect(() => {
    let active = true;
    const parsed = parseSearchQueryFromUrl(new URLSearchParams(paramsText));
    void fetchPartsSearch(parsed)
      .then((res) => {
        if (!active) return;
        setState((prev) => (res.ok ? { resolvedKey: paramsText, data: res.data, error: null } : { resolvedKey: paramsText, data: prev.data, error: res.error.message }));
      })
      .catch(() => {
        if (active) setState((prev) => ({ resolvedKey: paramsText, data: prev.data, error: 'تعذر تحميل نتائج البحث حاليًا' }));
      });
    return () => { active = false; };
  }, [paramsText]);

  const applyQuery = useCallback(
    (updater: (prev: PartSearchQuery) => PartSearchQuery) => {
      const next = updater(parseSearchQueryFromUrl(new URLSearchParams(paramsText)));
      const nextQs = serializeSearchQuery(next).toString();
      router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, { scroll: false });
    },
    [paramsText, pathname, router],
  );

  const pending = state.resolvedKey !== paramsText;
  return { query, data: state.data, loading: pending && state.data === null, refetching: pending && state.data !== null, error: state.error, applyQuery };
}
