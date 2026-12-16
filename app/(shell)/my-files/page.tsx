'use client';

import Link from 'next/link';
import { Upload } from 'lucide-react';
import { AuthRequiredNotice } from '../../../components/catalogs/AuthRequiredNotice';
import { MyFilesTable } from '../../../components/catalogs/MyFilesTable';
import { useMyFiles } from '../../../hooks/use-my-files';

function MyFilesHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">ملفاتي</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">ملفاتك المرفوعة وحالة معالجة كل ملف.</p>
      </div>
      <Link href="/upload" className="inline-flex items-center gap-2 rounded-lg bg-[#C23B00] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950 dark:hover:bg-[#e57c00]">
        <Upload className="h-4 w-4" aria-hidden="true" />
        <span>رفع كتالوج</span>
      </Link>
    </header>
  );
}

export default function MyFilesPage() {
  const { items, loading, authRequired, busyId, bannerMsg, errorMsg, handleDelete, handleRetry } = useMyFiles();
  if (authRequired) return <AuthRequiredNotice title="ملفاتي" />;
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <MyFilesHeader />
      {errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">{errorMsg}</div> : null}
      {bannerMsg ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">{bannerMsg}</div> : null}
      <MyFilesTable items={items} loading={loading} busyId={busyId} onDelete={(id) => { void handleDelete(id); }} onRetry={(id) => { void handleRetry(id); }} />
    </div>
  );
}
