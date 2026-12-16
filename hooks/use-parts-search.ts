'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  applySearchPatch,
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

const SEARCH_DEBOUNCE_MS = 300;

function useDebouncedQueryCommit(
  searchInput: string,
  queryQ: string,
  applyQuery: (updater: (prev: PartSearchQuery) => PartSearchQuery) => void,
) {
  useEffect(() => {
    if (searchInput.trim() === queryQ.trim()) return;
    const timer = window.setTimeout(() => {
      applyQuery((prev) => applySearchPatch(prev, { q: searchInput }));
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, queryQ, applyQuery]);
}

export function usePartsSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const paramsText = useSearchParams().toString();
  const query = useMemo(() => parseSearchQueryFromUrl(new URLSearchParams(paramsText)), [paramsText]);
  const [draft, setDraft] = useState({ base: query.q, value: query.q });
  const [state, setState] = useState<SearchFetchState>({ resolvedKey: null, data: null, error: null });
  const searchInput = draft.base === query.q ? draft.value : query.q;
  const setSearchInput = useCallback((value: string) => setDraft({ base: query.q, value }), [query.q]);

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
  useDebouncedQueryCommit(searchInput, query.q, applyQuery);
  const pending = state.resolvedKey !== paramsText;
  return { query, searchInput, setSearchInput, data: state.data, loading: pending && state.data === null, refetching: pending && state.data !== null, error: state.error, applyQuery };
}
