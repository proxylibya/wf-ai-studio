'use client';

import { Suspense } from 'react';
import { PartsSearchTable } from '../../../components/search/PartsSearchTable';
import { useCart } from '../../../hooks/use-cart';
import { usePartsSearch } from '../../../hooks/use-parts-search';

function SearchPageContent() {
  const { query, searchInput, setSearchInput, data, loading, refetching, error, applyQuery } = usePartsSearch();
  const isMerchant = data?.viewer === 'merchant';
  const isGuest = data?.viewer === 'guest';
  const { bookmarkedIds, busyPartId, errorMsg: cartErrorMsg, togglePart } = useCart(isMerchant);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">بحث وفر</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">ابحث بالاسم أو الرقم، وفلتر النتائج.</p>
        </div>
        {isGuest ? <span className="text-xs text-slate-500 dark:text-slate-400">نسخة الزائر — بلا سعر</span> : null}
      </header>
      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      ) : null}
      <PartsSearchTable
        query={query}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        data={data}
        loading={loading}
        refetching={refetching}
        bookmarkedIds={bookmarkedIds}
        busyPartId={busyPartId}
        cartErrorMsg={cartErrorMsg}
        onToggleCart={(partId, bookmarked) => { void togglePart(partId, bookmarked); }}
        onApplyQuery={applyQuery}
      />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl space-y-4"><div className="h-10 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-700" /><div className="h-72 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" /></div>}>
      <SearchPageContent />
    </Suspense>
  );
}
