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

function usePartsSearchFetch(paramsText: string) {
  const [state, setState] = useState<SearchFetchState>({ resolvedKey: null, data: null, error: null });
  useEffect(() => {
    const controller = new AbortController();
    const parsed = parseSearchQueryFromUrl(new URLSearchParams(paramsText));
    void fetchPartsSearch(parsed, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setState(
          res.ok
            ? { resolvedKey: paramsText, data: res.data, error: null }
            : { resolvedKey: paramsText, data: null, error: res.error.message },
        );
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setState({ resolvedKey: paramsText, data: null, error: 'تعذر تحميل نتائج البحث حاليا' });
      });
    return () => controller.abort();
  }, [paramsText]);
  return state;
}

export function usePartsSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const paramsText = useSearchParams().toString();
  const query = useMemo(() => parseSearchQueryFromUrl(new URLSearchParams(paramsText)), [paramsText]);
  const [draft, setDraft] = useState({ base: query.q, value: query.q });
  const state = usePartsSearchFetch(paramsText);
  const searchInput = draft.base === query.q ? draft.value : query.q;
  const setSearchInput = useCallback((value: string) => setDraft({ base: query.q, value }), [query.q]);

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
