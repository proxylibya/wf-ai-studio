'use client';

interface ProfilePasswordCardProps {
  currentPassword: string;
  newPassword: string;
  saving: boolean;
  statusMsg: string | null;
  errorMsg: string | null;
  onCurrentChange: (v: string) => void;
  onNewChange: (v: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

function PasswordFieldInputs({
  currentPassword,
  newPassword,
  saving,
  onCurrentChange,
  onNewChange,
}: Pick<ProfilePasswordCardProps, 'currentPassword' | 'newPassword' | 'saving' | 'onCurrentChange' | 'onNewChange'>) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <label htmlFor="profile-current-pass" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          كلمة المرور الحالية <span className="text-red-600">*</span>
        </label>
        <input id="profile-current-pass" type="password" required disabled={saving} value={currentPassword} onChange={(e) => onCurrentChange(e.target.value)} autoComplete="current-password" className={INPUT_CLASS} />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <label htmlFor="profile-new-pass" className="font-medium text-slate-800 dark:text-slate-200">
            كلمة المرور الجديدة <span className="text-red-600">*</span>
          </label>
          <span className="text-xs text-slate-500 dark:text-slate-400">تنهي كل الجلسات الأخرى</span>
        </div>
        <input id="profile-new-pass" type="password" required minLength={8} disabled={saving} value={newPassword} onChange={(e) => onNewChange(e.target.value)} autoComplete="new-password" className={INPUT_CLASS} />
      </div>
    </div>
  );
}

export function ProfilePasswordCard(props: ProfilePasswordCardProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">كلمة المرور</h2>
      <form onSubmit={props.onSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <PasswordFieldInputs currentPassword={props.currentPassword} newPassword={props.newPassword} saving={props.saving} onCurrentChange={props.onCurrentChange} onNewChange={props.onNewChange} />
        {props.statusMsg ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">{props.statusMsg}</div> : null}
        {props.errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{props.errorMsg}</div> : null}
        <button type="submit" disabled={props.saving} className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100 dark:hover:bg-[#22272e]">
          {props.saving ? 'جاري التحديث...' : 'تغيير كلمة المرور'}
        </button>
      </form>
    </section>
  );
}
