'use client';

import { User } from 'lucide-react';
import { useProfile } from '../../hooks/use-profile';
import { CitySelect } from '../auth/CitySelect';
import { AuthRequiredNotice } from '../catalogs/AuthRequiredNotice';
import { ProfilePasswordCard } from './ProfilePasswordCard';

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

type ProfileState = ReturnType<typeof useProfile>;

function ProfileSettingsCard({ s }: { s: ProfileState }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">الإعدادات</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">تعدل هنا البيانات غير المعرفة. رقم الهاتف هو المعرف ولا يعدل.</p>
      </div>
      <form onSubmit={(e) => void s.saveProfile(e)} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="profile-fullname" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">الاسم الكامل <span className="text-red-600">*</span></label>
            <input id="profile-fullname" type="text" required minLength={2} disabled={s.savingProfile} value={s.fullName} onChange={(e) => s.setFullName(e.target.value)} className={INPUT_CLASS} />
          </div>
          <div>
            <label htmlFor="profile-city" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">المدينة <span className="text-red-600">*</span></label>
            <CitySelect id="profile-city" value={s.city} onChange={s.setCity} disabled={s.savingProfile} />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <label htmlFor="profile-shop" className="font-medium text-slate-800 dark:text-slate-200">اسم المحل</label>
              <span className="text-xs text-slate-500 dark:text-slate-400">اختياري</span>
            </div>
            <input id="profile-shop" type="text" disabled={s.savingProfile} value={s.shopName} onChange={(e) => s.setShopName(e.target.value)} className={INPUT_CLASS} />
          </div>
        </div>
        <div className="md:w-1/3">
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <label htmlFor="profile-phone" className="font-medium text-slate-800 dark:text-slate-200">رقم الهاتف</label>
            <span className="text-xs text-slate-500 dark:text-slate-400">لا يعدل</span>
          </div>
          <input id="profile-phone" type="text" readOnly disabled dir="ltr" value={s.user?.phone ?? ''} className={`font-mono-digits bg-slate-50 opacity-80 dark:bg-[#14171b] ${INPUT_CLASS}`} />
        </div>
        {s.profileStatus ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">{s.profileStatus}</div> : null}
        {s.profileError ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{s.profileError}</div> : null}
        <button type="submit" disabled={s.savingProfile} className="h-10 rounded-lg bg-[#C23B00] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] disabled:opacity-60 dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]">{s.savingProfile ? 'جاري الحفظ...' : 'حفظ التغييرات'}</button>
      </form>
    </section>
  );
}

export function ProfileView() {
  const s = useProfile();
  if (s.authRequired) return <AuthRequiredNotice title="الملف الشخصي" />;
  if (s.loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }
  const subtitle = s.user?.shopName ? `${s.user.city} · ${s.user.shopName}` : (s.user?.city ?? '');

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">الملف الشخصي</h1>
      <section className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#C23B00]/10 text-[#C23B00] dark:bg-[#FF8B00]/15 dark:text-[#FF8B00]"><User className="h-6 w-6" aria-hidden="true" /></div>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-slate-900 dark:text-slate-100">{s.user?.fullName}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
        </div>
      </section>
      <ProfileSettingsCard s={s} />
      <ProfilePasswordCard currentPassword={s.currentPassword} newPassword={s.newPassword} saving={s.savingPassword} statusMsg={s.passwordStatus} errorMsg={s.passwordError} onCurrentChange={s.setCurrentPassword} onNewChange={s.setNewPassword} onSubmit={(e) => void s.savePassword(e)} />
    </div>
  );
}
