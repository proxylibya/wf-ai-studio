'use client';

import { AlertTriangle, CheckCircle2, Edit3, Save } from 'lucide-react';
import { useState } from 'react';
import type { MetadataSource } from '../../shared/constants';
import type { ExtractionMetadataDto } from '../../shared/contracts/index';

const SOURCE_LABELS: Record<MetadataSource, string> = {
  'first-page-text': 'نص الصفحة الأولى',
  'header-image-ocr': 'قراءة صورة الترويسة',
  'footer-scan': 'مسح التذييل المتكرر',
  'pdf-info': 'بيانات الملف الوصفية',
  'filename-fallback': 'اقتراح من اسم الملف',
  'manual-override': 'تعديل يدوي',
};

function SupplierStatusIcon({ complete }: { complete: boolean }) {
  if (complete) return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />;
  return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />;
}

function SupplierSummary({ metadata, editing, onToggle }: { metadata: ExtractionMetadataDto; editing: boolean; onToggle: () => void }) {
  const supSource = metadata.supplierSource ? SOURCE_LABELS[metadata.supplierSource] : null;
  const dateSource = metadata.issuedAtSource ? SOURCE_LABELS[metadata.issuedAtSource] : null;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <SupplierStatusIcon complete={!metadata.firstPageMetadataIncomplete} />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            المورد: {metadata.normalizedSupplierName ?? metadata.rawSupplierName ?? 'غير محدد — يحتاج مراجعة الأدمن'}
          </p>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <span>ثقة</span>
            <span className="font-mono-digits" dir="ltr">{Math.round(metadata.supplierConfidence * 100)}%</span>
            {supSource ? <span>({supSource})</span> : null}
          </span>
        </div>
        {metadata.supplierWarning ? <p className="text-xs text-amber-700 dark:text-amber-300">{metadata.supplierWarning}</p> : null}
        <p className="text-xs text-slate-500 dark:text-slate-400">
          تاريخ الإصدار: <span className="font-mono-digits" dir="ltr">{metadata.issuedAt ?? 'غير متوفر'}</span>
          {dateSource ? ` (${dateSource})` : ''}
          {metadata.headerImageDetected ? ' · تم رصد شعار/صورة في الصفحة الأولى' : ''}
        </p>
      </div>
      <button type="button" onClick={onToggle} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#C23B00] hover:text-[#C23B00] dark:border-[#2a3038] dark:text-slate-200 dark:hover:border-[#FF8B00] dark:hover:text-[#FF8B00]">
        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
        {editing ? 'إلغاء' : 'تصحيح المورد والتاريخ'}
      </button>
    </div>
  );
}

function SupplierOverrideForm(props: { initialName: string; initialDate: string; saving: boolean; onSubmit: (name: string, date: string) => Promise<void> }) {
  const [nameInput, setNameInput] = useState(props.initialName);
  const [dateInput, setDateInput] = useState(props.initialDate);
  function handleForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (nameInput.trim().length >= 2) void props.onSubmit(nameInput.trim(), dateInput.trim());
  }
  return (
    <form onSubmit={handleForm} className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row dark:border-[#2a3038]">
      <input type="text" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="مثال: شركة القمة الدولية لقطع غيار السيارات" className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-[#343b45] dark:bg-[#131619] dark:text-slate-100" required />
      <input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-[#343b45] dark:bg-[#131619] dark:text-slate-100" dir="ltr" />
      <button type="submit" disabled={props.saving} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C23B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#a63200] disabled:opacity-60 dark:bg-[#FF8B00] dark:text-slate-950">
        <Save className="h-3.5 w-3.5" aria-hidden="true" />
        {props.saving ? 'جاري الحفظ...' : 'حفظ التعديل'}
      </button>
    </form>
  );
}

export function LabMetadataBanner({ metadata, saving, onSaveOverride }: { metadata: ExtractionMetadataDto; saving: boolean; onSaveOverride: (supplierName: string, issuedAt: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  async function submit(name: string, date: string) {
    await onSaveOverride(name, date);
    setEditing(false);
  }
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <SupplierSummary metadata={metadata} editing={editing} onToggle={() => setEditing((v) => !v)} />
      {editing ? <SupplierOverrideForm initialName={metadata.rawSupplierName ?? ''} initialDate={metadata.issuedAt ?? ''} saving={saving} onSubmit={submit} /> : null}
    </div>
  );
}
