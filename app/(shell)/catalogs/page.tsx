'use client';

import { PublicCatalogsTable } from '../../../components/catalogs/PublicCatalogsTable';
import { usePublicCatalogs } from '../../../hooks/use-public-catalogs';

export default function CatalogsPage() {
  const { items, loading, error } = usePublicCatalogs();

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">الكتالوج</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          كل ملف مكتمل، وكل صف يفتح قطعه مفلترة.
        </p>
      </header>
      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      ) : null}
      <PublicCatalogsTable items={items} loading={loading} />
    </div>
  );
}
