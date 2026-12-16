'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LogOut, Settings, User } from 'lucide-react';
import type { AuthUserSummary } from '../../shared/contracts/index';

export interface AccountMenuProps {
  user: AuthUserSummary | null;
  onSignOut: () => Promise<void>;
}

function SignOutConfirm({ busy, onConfirm, onCancel }: { busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="border-t border-slate-100 p-2 dark:border-[#2a3038]">
      <p className="mb-2 text-xs text-slate-600 dark:text-slate-300">تأكيد تسجيل الخروج؟</p>
      <div className="flex gap-1.5">
        <button type="button" disabled={busy} onClick={onConfirm} className="flex-1 rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60">
          {busy ? 'جاري...' : 'تأكيد'}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#323943] dark:text-slate-200 dark:hover:bg-[#252b33]">
          إلغاء
        </button>
      </div>
    </div>
  );
}

function AccountDropdown(props: {
  user: AuthUserSummary;
  confirming: boolean;
  busy: boolean;
  onClose: () => void;
  onAskConfirm: () => void;
  onConfirmSignOut: () => void;
  onCancelConfirm: () => void;
}) {
  return (
    <div className="absolute end-0 z-40 mt-2 w-52 rounded-lg border border-slate-200 bg-white shadow-lg dark:border-[#2e353e] dark:bg-[#1b1f24]">
      <div className="border-b border-slate-100 px-3 py-2.5 dark:border-[#2a3038]">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{props.user.fullName}</p>
        <p className="font-mono-digits text-xs text-slate-500 dark:text-slate-400" dir="ltr">{props.user.phone}</p>
      </div>
      <div className="py-1 text-sm">
        <Link href="/profile" onClick={props.onClose} className="flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#252b33]">
          <User className="h-4 w-4" aria-hidden="true" />
          <span>حسابي</span>
        </Link>
        <Link href="/profile" onClick={props.onClose} className="flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#252b33]">
          <Settings className="h-4 w-4" aria-hidden="true" />
          <span>إعدادات</span>
        </Link>
        {!props.confirming ? (
          <button type="button" onClick={props.onAskConfirm} className="flex w-full items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>تسجيل الخروج</span>
          </button>
        ) : null}
      </div>
      {props.confirming ? <SignOutConfirm busy={props.busy} onConfirm={props.onConfirmSignOut} onCancel={props.onCancelConfirm} /> : null}
    </div>
  );
}

export function AccountMenu({ user, onSignOut }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setConfirming(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!user) {
    return (
      <Link href="/sign-in" className="inline-flex h-9 items-center rounded-lg bg-[#C23B00] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#a83300] dark:bg-[#D9480F] dark:hover:bg-[#b83b0a]">
        تسجيل الدخول
      </Link>
    );
  }

  return (
    <div ref={menuRef} className="relative">
      <button type="button" aria-expanded={open} aria-label="قائمة الحساب" onClick={() => setOpen((p) => !p)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-[#2e353e] dark:bg-[#1b1f24] dark:text-slate-100 dark:hover:bg-[#252b33]">
        <User className="h-4 w-4" aria-hidden="true" />
        <span className="hidden max-w-[120px] truncate sm:inline">{user.fullName}</span>
      </button>
      {open ? (
        <AccountDropdown user={user} confirming={confirming} busy={busy} onClose={() => setOpen(false)} onAskConfirm={() => setConfirming(true)} onCancelConfirm={() => setConfirming(false)} onConfirmSignOut={() => { setBusy(true); void onSignOut().finally(() => { setBusy(false); setConfirming(false); setOpen(false); }); }} />
      ) : null}
    </div>
  );
}
