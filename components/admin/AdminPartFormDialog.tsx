'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { PART_FAMILIES, type PartFamilyKey } from '../../shared/constants';
import type { AdminPartItemDto, AdminPartPayload } from '../../shared/contracts/index';

interface AdminPartFormDialogProps {
  part: AdminPartItemDto | null;
  suppliers: Array<{ id: string; name: string }>;
  catalogs: Array<{ id: string; originalFilename: string }>;
  onClose: () => void;
  onSave: (payload: AdminPartPayload, existingId: string | null) => Promise<string | null>;
}

interface PartFormState {
  supplierId: string;
  catalogId: string;
  itemNumber: string;
  itemName: string;
  carModel: string;
  originalNumber: string;
  type: string;
  family: PartFamilyKey;
  pricePrimary: string;
  priceSecondaryAmount: string;
  priceSecondaryLabel: string;
}

function PartMetaInputs(p: { state: PartFormState; suppliers: Array<{ id: string; name: string }>; catalogs: Array<{ id: string; originalFilename: string }>; isEdit: boolean; onPatch: (n: Partial<PartFormState>) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="mb-1 block text-xs font-medium">المورد *</label>
        <select required value={p.state.supplierId} onChange={(e) => p.onPatch({ supplierId: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-[#2e353e] dark:bg-[#131619]">
          <option value="">اختر المورد</option>
          {p.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {!p.isEdit ? (
        <div>
          <label className="mb-1 block text-xs font-medium">الكتالوج (اختياري)</label>
          <select value={p.state.catalogId} onChange={(e) => p.onPatch({ catalogId: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-[#2e353e] dark:bg-[#131619]">
            <option value="">إضافات يدوية — الإدارة</option>
            {p.catalogs.map((c) => <option key={c.id} value={c.id}>{c.originalFilename}</option>)}
          </select>
        </div>
      ) : null}
      <div>
        <label className="mb-1 block text-xs font-medium">العائلة *</label>
        <select value={p.state.family} onChange={(e) => p.onPatch({ family: e.target.value as PartFamilyKey })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-[#2e353e] dark:bg-[#131619]">
          {PART_FAMILIES.map((f) => <option key={f.key} value={f.key}>{f.labelAr}</option>)}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium">النوع *</label>
        <input type="text" required value={p.state.type} onChange={(e) => p.onPatch({ type: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-[#2e353e] dark:bg-[#131619]" />
      </div>
    </div>
  );
}

function PartDetailInputs({ state, onPatch }: { state: PartFormState; onPatch: (next: Partial<PartFormState>) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div><label className="mb-1 block text-xs font-medium">رقم الصنف *</label><input type="text" required value={state.itemNumber} onChange={(e) => onPatch({ itemNumber: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-mono-digits dark:border-[#2e353e] dark:bg-[#131619]" /></div>
      <div><label className="mb-1 block text-xs font-medium">الرقم الأصلي *</label><input type="text" required value={state.originalNumber} onChange={(e) => onPatch({ originalNumber: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-mono-digits dark:border-[#2e353e] dark:bg-[#131619]" /></div>
      <div className="sm:col-span-2"><label className="mb-1 block text-xs font-medium">اسم الصنف *</label><input type="text" required value={state.itemName} onChange={(e) => onPatch({ itemName: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-[#2e353e] dark:bg-[#131619]" /></div>
      <div><label className="mb-1 block text-xs font-medium">موديل السيارة</label><input type="text" value={state.carModel} onChange={(e) => onPatch({ carModel: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-[#2e353e] dark:bg-[#131619]" /></div>
      <div><label className="mb-1 block text-xs font-medium">السعر الأساسي (د.ل)</label><input type="text" value={state.pricePrimary} onChange={(e) => onPatch({ pricePrimary: e.target.value })} placeholder="45.500" className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-mono-digits dark:border-[#2e353e] dark:bg-[#131619]" /></div>
      <div><label className="mb-1 block text-xs font-medium">السعر الثاني (اختياري)</label><input type="text" value={state.priceSecondaryAmount} onChange={(e) => onPatch({ priceSecondaryAmount: e.target.value })} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-mono-digits dark:border-[#2e353e] dark:bg-[#131619]" /></div>
      <div><label className="mb-1 block text-xs font-medium">تسمية السعر الثاني</label><input type="text" value={state.priceSecondaryLabel} onChange={(e) => onPatch({ priceSecondaryLabel: e.target.value })} placeholder="آجل / جملة" className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-[#2e353e] dark:bg-[#131619]" /></div>
    </div>
  );
}

function initialPartState(part: AdminPartItemDto | null, defaultSupplierId: string): PartFormState {
  return {
    supplierId: part?.supplierId ?? defaultSupplierId,
    catalogId: part?.catalogId ?? '',
    itemNumber: part?.itemNumber ?? '',
    itemName: part?.itemName ?? '',
    carModel: part?.carModel ?? '',
    originalNumber: part?.originalNumber ?? '',
    type: part?.type ?? '',
    family: part?.family ?? 'engine',
    pricePrimary: part?.pricePrimary ?? '',
    priceSecondaryAmount: part?.priceSecondaryAmount ?? '',
    priceSecondaryLabel: part?.priceSecondaryLabel ?? '',
  };
}

export function AdminPartFormDialog({ part, suppliers, catalogs, onClose, onSave }: AdminPartFormDialogProps) {
  const [state, setState] = useState<PartFormState>(() => initialPartState(part, suppliers[0]?.id ?? ''));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const patch = (next: Partial<PartFormState>) => setState((p) => ({ ...p, ...next }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setErrorMsg(null);
    const err = await onSave({
      supplierId: state.supplierId, ...(state.catalogId ? { catalogId: state.catalogId } : {}),
      itemNumber: state.itemNumber, itemName: state.itemName, carModel: state.carModel || null,
      originalNumber: state.originalNumber, type: state.type, family: state.family,
      pricePrimary: state.pricePrimary || null, priceSecondaryAmount: state.priceSecondaryAmount || null, priceSecondaryLabel: state.priceSecondaryLabel || null,
    }, part?.id ?? null);
    setSaving(false);
    if (err) setErrorMsg(err); else onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={part ? 'تعديل قطعة' : 'إضافة قطعة يدوية'}>
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">{part ? 'تعديل القطعة' : 'إضافة قطعة يدوية'}</h2><button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-[#252b33]"><X className="h-4 w-4" /></button></div>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {errorMsg ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">{errorMsg}</p> : null}
          {suppliers.length === 0 ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">لا يوجد موردون نشطون بعد؛ ارفع كتالوجًا أولًا لتسجيل مورد.</p> : null}
          <PartMetaInputs state={state} suppliers={suppliers} catalogs={catalogs} isEdit={Boolean(part)} onPatch={patch} />
          <PartDetailInputs state={state} onPatch={patch} />
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-300 px-4 text-sm dark:border-[#2e353e]">إلغاء</button><button type="submit" disabled={saving || suppliers.length === 0} className="h-9 rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white hover:bg-[#a83300] disabled:opacity-50 dark:bg-[#D9480F]">{saving ? 'جار الحفظ...' : 'حفظ'}</button></div>
        </form>
      </div>
    </div>
  );
}
