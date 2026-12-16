'use client';

import { AuthRequiredNotice } from '../../../components/catalogs/AuthRequiredNotice';
import { QuotaSummaryCard } from '../../../components/catalogs/QuotaSummaryCard';
import { UploadDropzone } from '../../../components/catalogs/UploadDropzone';
import { useUploadCatalog } from '../../../hooks/use-upload-catalog';

function UploadHeader() {
  return (
    <header className="space-y-1">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">رفع كتالوج</h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        ملف مورد واحد: Excel أو PDF أو Word حتى 100MB. المعالجة تبدأ تلقائيا.
      </p>
    </header>
  );
}

export default function UploadPage() {
  const { quota, loading, authRequired, uploading, errorMessage, duplicateOf, successFilename, handleSelectFile } = useUploadCatalog();
  if (authRequired) return <AuthRequiredNotice title="رفع كتالوج" />;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <UploadHeader />
      <QuotaSummaryCard quota={quota} />
      {loading ? (
        <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[#2a3038] dark:bg-[#1b1f24]" aria-hidden="true" />
      ) : (
        <UploadDropzone
          uploading={uploading}
          errorMessage={errorMessage}
          duplicateOf={duplicateOf}
          successFilename={successFilename}
          onSelectFile={(file) => { void handleSelectFile(file); }}
        />
      )}
    </div>
  );
}
