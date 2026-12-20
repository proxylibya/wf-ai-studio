'use client';

import { FlaskConical, RefreshCw, UploadCloud } from 'lucide-react';

export function LabToolbar(props: {
  running: boolean;
  engineLabel: string | null;
  onRunSample: (refresh: boolean) => void;
  onPickFile: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#C23B00]/10 text-[#C23B00] dark:bg-[#FF8B00]/15 dark:text-[#FF8B00]">
          <FlaskConical className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-0.5">
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">مختبر الاستخراج (المحرك V2)</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            فحص فعلي لملف <code className="mx-1 font-mono-digits" dir="ltr">05_1285e62f.pdf</code> أو أي كتالوج مع تفكيك الأعمدة.
            {props.engineLabel ? ` · المحرك: ${props.engineLabel}` : ''}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" disabled={props.running} onClick={() => props.onRunSample(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#C23B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#a63200] disabled:opacity-60 dark:bg-[#FF8B00] dark:text-slate-950">
          <RefreshCw className={`h-3.5 w-3.5 ${props.running ? 'animate-spin' : ''}`} aria-hidden="true" />
          {props.running ? 'جاري التحليل...' : 'تشغيل على ملف 05'}
        </button>
        <button type="button" disabled={props.running} onClick={props.onPickFile} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#C23B00] hover:text-[#C23B00] disabled:opacity-60 dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-200">
          <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
          رفع ملف للفحص
        </button>
      </div>
    </div>
  );
}
