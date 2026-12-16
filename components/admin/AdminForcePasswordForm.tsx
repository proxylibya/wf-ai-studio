'use client';

import { useState } from 'react';
import { changeAdminPasswordRequest } from '../../lib/admin-client';

interface AdminForcePasswordFormProps {
  onCompleted: () => Promise<void>;
}

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

function ForcePasswordFields({
  currentPassword,
  newPassword,
  submitting,
  onCurrent,
  onNew,
}: {
  currentPassword: string;
  newPassword: string;
  submitting: boolean;
  onCurrent: (v: string) => void;
  onNew: (v: string) => void;
}) {
  return (
    <>
      <div>
        <label htmlFor="admin-cur-pass" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">كلمة المرور الحالية <span className="text-red-600">*</span></label>
        <input id="admin-cur-pass" type="password" required disabled={submitting} value={currentPassword} onChange={(e) => onCurrent(e.target.value)} className={INPUT_CLASS} />
      </div>
      <div>
        <label htmlFor="admin-new-pass" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">كلمة المرور الجديدة <span className="text-red-600">*</span></label>
        <input id="admin-new-pass" type="password" required minLength={8} disabled={submitting} value={newPassword} onChange={(e) => onNew(e.target.value)} className={INPUT_CLASS} />
      </div>
    </>
  );
}

export function AdminForcePasswordForm({ onCompleted }: AdminForcePasswordFormProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null); setSubmitting(true);
    try {
      const res = await changeAdminPasswordRequest({ currentPassword, newPassword });
      if (!res.ok) setErrorMsg(res.error.message);
      else { setCurrentPassword(''); setNewPassword(''); await onCompleted(); }
    } catch { setErrorMsg('تعذر تحديث كلمة المرور، يرجى المحاولة لاحقا'); }
    finally { setSubmitting(false); }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-amber-300 bg-white p-6 dark:border-amber-800/60 dark:bg-[#1b1f24]">
      <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">تغيير كلمة المرور الأولية</h1>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">يجب تعيين كلمة مرور جديدة لحساب الإدارة قبل استخدام لوحة التحكم.</p>
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
        <ForcePasswordFields currentPassword={currentPassword} newPassword={newPassword} submitting={submitting} onCurrent={setCurrentPassword} onNew={setNewPassword} />
        {errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{errorMsg}</div> : null}
        <button type="submit" disabled={submitting} className="h-11 w-full rounded-lg bg-[#C23B00] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F]">{submitting ? 'جاري التحديث...' : 'حفظ ومتابعة'}</button>
      </form>
    </div>
  );
}
