'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { LIMITS, type UserStatus } from '../../shared/constants';
import type { AdminUpdateUserRequest, AdminUserItemDto } from '../../shared/contracts/index';
import { CitySelect } from '../auth/CitySelect';

interface AdminUserEditDialogProps {
  user: AdminUserItemDto;
  onClose: () => void;
  onSave: (userId: string, payload: AdminUpdateUserRequest) => Promise<string | null>;
}

function QuotaFields({
  monthly,
  active,
  onMonthly,
  onActive,
}: {
  monthly: string;
  active: string;
  onMonthly: (v: string) => void;
  onActive: (v: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
          تجاوز الحصة الشهرية (حتى {LIMITS.ADMIN_MONTHLY_OVERRIDE})
        </label>
        <input type="number" min={1} max={LIMITS.ADMIN_MONTHLY_OVERRIDE} value={monthly} onChange={(e) => onMonthly(e.target.value)} placeholder="افتراضي (50)" className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono-digits dark:border-[#2e353e] dark:bg-[#131619]" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
          تجاوز الحصة النشطة (حتى {LIMITS.ADMIN_ACTIVE_OVERRIDE})
        </label>
        <input type="number" min={1} max={LIMITS.ADMIN_ACTIVE_OVERRIDE} value={active} onChange={(e) => onActive(e.target.value)} placeholder="افتراضي (300)" className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono-digits dark:border-[#2e353e] dark:bg-[#131619]" />
      </div>
    </div>
  );
}

function UserIdentityFields({
  fullName,
  city,
  shopName,
  status,
  onFullName,
  onCity,
  onShopName,
  onStatus,
}: {
  fullName: string;
  city: string;
  shopName: string;
  status: UserStatus;
  onFullName: (v: string) => void;
  onCity: (v: string) => void;
  onShopName: (v: string) => void;
  onStatus: (v: UserStatus) => void;
}) {
  return (
    <>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">الاسم الكامل</label>
        <input type="text" required value={fullName} onChange={(e) => onFullName(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-[#2e353e] dark:bg-[#131619]" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">المدينة</label><CitySelect id="admin-edit-city" value={city} onChange={onCity} /></div>
        <div><label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">اسم المحل</label><input type="text" value={shopName} onChange={(e) => onShopName(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-[#2e353e] dark:bg-[#131619]" /></div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">الحالة</label>
        <select value={status} onChange={(e) => onStatus(e.target.value as UserStatus)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-[#2e353e] dark:bg-[#131619]">
          <option value="active">نشط</option>
          <option value="blocked">محظور</option>
        </select>
      </div>
    </>
  );
}

export function AdminUserEditDialog({ user, onClose, onSave }: AdminUserEditDialogProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [city, setCity] = useState(user.city);
  const [shopName, setShopName] = useState(user.shopName ?? '');
  const [status, setStatus] = useState<UserStatus>(user.status);
  const [monthly, setMonthly] = useState(user.monthlyQuotaOverride ? String(user.monthlyQuotaOverride) : '');
  const [active, setActive] = useState(user.activeQuotaOverride ? String(user.activeQuotaOverride) : '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    const err = await onSave(user.id, { fullName: fullName.trim(), city: city as AdminUpdateUserRequest['city'], shopName: shopName.trim() || null, status, monthlyQuotaOverride: monthly.trim() ? Number(monthly) : null, activeQuotaOverride: active.trim() ? Number(active) : null });
    setSaving(false);
    if (err) setErrorMsg(err);
    else onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="تعديل بيانات المستخدم">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">تعديل المستخدم</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#252b33]"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {errorMsg ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">{errorMsg}</p> : null}
          <UserIdentityFields fullName={fullName} city={city} shopName={shopName} status={status} onFullName={setFullName} onCity={setCity} onShopName={setShopName} onStatus={setStatus} />
          <QuotaFields monthly={monthly} active={active} onMonthly={setMonthly} onActive={setActive} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-300 px-4 text-sm font-medium dark:border-[#2e353e]">إلغاء</button>
            <button type="submit" disabled={saving} className="h-9 rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F]">{saving ? 'جار الحفظ...' : 'حفظ التغييرات'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
