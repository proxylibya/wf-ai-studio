'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { AdminCatalogItemDto, AdminUpdateCatalogMetadataRequest } from '../../shared/contracts/index';

interface AdminFileMetadataDialogProps {
  file: AdminCatalogItemDto;
  onClose: () => void;
  onSave: (catalogId: string, payload: AdminUpdateCatalogMetadataRequest) => Promise<string | null>;
}

function MetadataDialogFields(props: {
  supplierName: string;
  issuedAt: string;
  saving: boolean;
  errorMsg: string | null;
  onSupplierChange: (v: string) => void;
  onIssuedAtChange: (v: string) => void;
  onClose: () => void;
}) {
  return (
    <>
      {props.errorMsg ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {props.errorMsg}
        </p>
      ) : null}
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">اسم الشركة الموردة</label>
        <input type="text" required minLength={2} value={props.supplierName} onChange={(e) => props.onSupplierChange(e.target.value)} placeholder="مثال: شركة القمة الدولية لقطع غيار السيارات" className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-[#2e353e] dark:bg-[#131619]" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">تاريخ الإصدار / الطباعة</label>
        <input type="date" value={props.issuedAt} onChange={(e) => props.onIssuedAtChange(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono-digits dark:border-[#2e353e] dark:bg-[#131619]" dir="ltr" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={props.onClose} className="h-9 rounded-lg border border-slate-300 px-4 text-sm font-medium dark:border-[#2e353e]">إلغاء</button>
        <button type="submit" disabled={props.saving} className="h-9 rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F]">
          {props.saving ? 'جاري الحفظ...' : 'حفظ التعديل'}
        </button>
      </div>
    </>
  );
}

export function AdminFileMetadataDialog({ file, onClose, onSave }: AdminFileMetadataDialogProps) {
  const [form, setForm] = useState({ supplierName: file.supplierName ?? '', issuedAt: file.issuedAt ?? '', saving: false, errorMsg: null as string | null });

  async function onSubmitMetadata(e: FormEvent) {
    e.preventDefault();
    setForm((prev) => ({ ...prev, saving: true, errorMsg: null }));
    const err = await onSave(file.id, { supplierName: form.supplierName.trim(), issuedAt: form.issuedAt.trim() || null });
    if (err) setForm((prev) => ({ ...prev, saving: false, errorMsg: err }));
    else onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="تعديل بيانات الصفحة الأولى">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">مراجعة المورد وتاريخ الإصدار</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#252b33]"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
        <p className="mb-3 truncate text-xs text-slate-500 dark:text-slate-400">{file.originalFilename}</p>
        <form onSubmit={(e) => void onSubmitMetadata(e)} className="space-y-3">
          <MetadataDialogFields
            supplierName={form.supplierName}
            issuedAt={form.issuedAt}
            saving={form.saving}
            errorMsg={form.errorMsg}
            onSupplierChange={(supplierName) => setForm((p) => ({ ...p, supplierName }))}
            onIssuedAtChange={(issuedAt) => setForm((p) => ({ ...p, issuedAt }))}
            onClose={onClose}
          />
        </form>
      </div>
    </div>
  );
}
