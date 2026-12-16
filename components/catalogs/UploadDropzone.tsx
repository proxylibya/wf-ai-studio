'use client';

import { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import type { DuplicateCatalogInfoDto } from '../../shared/contracts/index';
import { UploadFeedbackBanner } from './UploadFeedbackBanner';

export interface UploadDropzoneProps {
  uploading: boolean;
  errorMessage: string | null;
  duplicateOf: DuplicateCatalogInfoDto | null;
  successFilename: string | null;
  onSelectFile: (file: File) => void;
}

function DesktopDropArea({
  uploading,
  dragging,
  onDragState,
  onDropFiles,
  onPick,
}: {
  uploading: boolean;
  dragging: boolean;
  onDragState: (active: boolean) => void;
  onDropFiles: (files: FileList | null) => void;
  onPick: () => void;
}) {
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); onDragState(true); }}
      onDragLeave={() => onDragState(false)}
      onDrop={(e) => { e.preventDefault(); onDragState(false); onDropFiles(e.dataTransfer.files); }}
      className={`hidden rounded-xl border-2 border-dashed p-10 text-center transition-colors sm:block ${
        dragging
          ? 'border-[#C23B00] bg-orange-50/70 dark:border-[#FF8B00] dark:bg-[#2a211b]'
          : 'border-slate-300 bg-white dark:border-[#343b45] dark:bg-[#1b1f24]'
      }`}
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-3">
        {uploading ? <Loader2 className="h-8 w-8 animate-spin text-[#C23B00] dark:text-[#FF8B00]" aria-hidden="true" /> : <Upload className="h-8 w-8 text-[#C23B00] dark:text-[#FF8B00]" aria-hidden="true" />}
        <button type="button" disabled={uploading} onClick={onPick} className="text-base font-semibold text-slate-900 underline-offset-4 hover:underline disabled:opacity-60 dark:text-slate-100">
          {uploading ? 'جاري رفع الملف...' : 'اسحب الملف هنا أو اختره من جهازك'}
        </button>
        <p className="font-mono-digits text-xs text-slate-500 dark:text-slate-400" dir="ltr">
          Excel (xls, xlsx) · PDF · Word (doc, docx) — 100MB max
        </p>
      </div>
    </div>
  );
}

export function UploadDropzone(props: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (file && !props.uploading) props.onSelectFile(file);
  }
  return (
    <div className="space-y-4">
      <input ref={inputRef} type="file" aria-label="اختر ملف كتالوج للرفع" accept=".xlsx,.xls,.pdf,.docx,.doc" className="sr-only" onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} />
      <DesktopDropArea uploading={props.uploading} dragging={dragging} onDragState={setDragging} onDropFiles={handleFiles} onPick={() => inputRef.current?.click()} />
      <div className="space-y-2 sm:hidden">
        <button type="button" disabled={props.uploading} onClick={() => inputRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C23B00] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#a63200] disabled:opacity-60 dark:bg-[#FF8B00] dark:text-slate-950">
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{props.uploading ? 'جاري الرفع...' : 'رفع ملف'}</span>
        </button>
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Excel · PDF · Word — حتى <span className="font-mono-digits" dir="ltr">100MB</span>
        </p>
      </div>
      <UploadFeedbackBanner errorMessage={props.errorMessage} duplicateOf={props.duplicateOf} successFilename={props.successFilename} />
    </div>
  );
}
