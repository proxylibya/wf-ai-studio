'use client';

import Link from 'next/link';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { DuplicateCatalogInfoDto } from '../../shared/contracts/index';

function ErrorBanner({ message, duplicateOf }: { message: string; duplicateOf: DuplicateCatalogInfoDto | null }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {duplicateOf ? (
        <Link href={`/search?file=${duplicateOf.id}`} className="font-semibold underline underline-offset-4">
          فتح الملف الأصلي ({duplicateOf.originalFilename})
        </Link>
      ) : null}
    </div>
  );
}

function SuccessBanner({ filename }: { filename: string }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>تم رفع «{filename}» وإضافته للمعالجة.</span>
      </div>
      <Link href="/my-files" className="font-semibold underline underline-offset-4">
        الانتقال إلى ملفاتي
      </Link>
    </div>
  );
}

export function UploadFeedbackBanner({
  errorMessage,
  duplicateOf,
  successFilename,
}: {
  errorMessage: string | null;
  duplicateOf: DuplicateCatalogInfoDto | null;
  successFilename: string | null;
}) {
  return (
    <>
      {errorMessage ? <ErrorBanner message={errorMessage} duplicateOf={duplicateOf} /> : null}
      {successFilename ? <SuccessBanner filename={successFilename} /> : null}
    </>
  );
}
