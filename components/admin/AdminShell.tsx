'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Menu, User, X } from 'lucide-react';
import { useAdminSession } from '../../hooks/use-admin-session';
import { ThemeToggle } from '../layout/ThemeToggle';
import { AdminForcePasswordForm } from './AdminForcePasswordForm';

const ADMIN_NAV = [
  { href: '/admin', label: 'لوحة القيادة' },
  { href: '/admin/users', label: 'المستخدمون' },
  { href: '/admin/files', label: 'الملفات' },
  { href: '/admin/suppliers', label: 'الموردون' },
  { href: '/admin/parts', label: 'القطع' },
  { href: '/admin/settings', label: 'الإعدادات' },
  { href: '/admin/contact-messages', label: 'رسائل التواصل' },
  { href: '/admin/audit-log', label: 'سجل النشاط' },
] as const;

function AdminAccountMenu({ fullName, onSignOut }: { fullName: string; onSignOut: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-label="حساب الإدارة" aria-expanded={open} onClick={() => setOpen((p) => !p)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-[#2e353e] dark:bg-[#1b1f24] dark:text-slate-100 dark:hover:bg-[#252b33]">
        <User className="h-4 w-4" aria-hidden="true" />
        <span className="hidden max-w-[120px] truncate sm:inline">{fullName}</span>
      </button>
      {open ? (
        <div className="absolute end-0 z-40 mt-2 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-[#2e353e] dark:bg-[#1b1f24]">
          <button type="button" onClick={() => { setOpen(false); void onSignOut(); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function AdminNavLinks({ pathname, onSelect }: { pathname: string; onSelect?: () => void }) {
  return (
    <nav className="space-y-1 p-3" aria-label="تنقل الإدارة">
      {ADMIN_NAV.map((item) => {
        const active = pathname === item.href;
        return (
          <Link key={item.href} href={item.href} {...(onSelect ? { onClick: onSelect } : {})} className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-[#C23B00]/10 text-[#C23B00] dark:bg-[#FF8B00]/15 dark:text-[#FF8B00]' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#252b33]'}`}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function AdminHeader({
  fullName,
  showMenuToggle,
  drawerOpen,
  onToggleDrawer,
  onSignOut,
}: {
  fullName: string | null;
  showMenuToggle: boolean;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onSignOut: () => Promise<void>;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-[#2a3038] dark:bg-[#1b1f24] lg:px-6">
      <div className="flex items-center gap-3">
        {showMenuToggle ? (
          <button type="button" aria-label="فتح قائمة الإدارة" onClick={onToggleDrawer} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 lg:hidden dark:border-[#2e353e]">
            {drawerOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        ) : null}
        <Link href="/admin" className="text-lg font-bold whitespace-nowrap shrink-0 text-slate-900 dark:text-slate-100">
          منصة <span className="text-[#C23B00] dark:text-[#FF8B00]">وفر</span> · الإدارة
        </Link>
      </div>
      <div className="flex items-center gap-2.5">
        <ThemeToggle />
        {fullName ? <AdminAccountMenu fullName={fullName} onSignOut={onSignOut} /> : null}
      </div>
    </header>
  );
}

function AdminSignInNotice() {
  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <h1 className="text-xl font-bold">دخول الإدارة مطلوب</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">هذه المنطقة مخصصة لإدارة المنصة بجلسة مستقلة.</p>
        <Link href="/admin/sign-in" className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#C23B00] px-5 text-sm font-semibold text-white hover:bg-[#a83300] dark:bg-[#D9480F]">تسجيل دخول الإدارة</Link>
      </div>
    </main>
  );
}

function AdminWorkspace({ pathname, drawerOpen, onCloseDrawer, children }: { pathname: string; drawerOpen: boolean; onCloseDrawer: () => void; children: ReactNode }) {
  return (
    <div className="flex">
      <aside className="hidden w-60 shrink-0 border-e border-slate-200 bg-white dark:border-[#2a3038] dark:bg-[#1b1f24] lg:block lg:min-h-[calc(100vh-3.5rem)]">
        <AdminNavLinks pathname={pathname} />
      </aside>
      {drawerOpen ? (
        <div className="fixed inset-0 top-14 z-30 bg-black/40 lg:hidden" onClick={onCloseDrawer}>
          <aside className="h-full w-64 bg-white dark:bg-[#1b1f24]" onClick={(e) => e.stopPropagation()}>
            <AdminNavLinks pathname={pathname} onSelect={onCloseDrawer} />
          </aside>
        </div>
      ) : null}
      <main className="min-w-0 flex-1 p-4 lg:p-6">{children}</main>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, mustChangePassword, loading, reload, signOut } = useAdminSession();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-slate-900 dark:bg-[#131619] dark:text-slate-100">
      <AdminHeader
        fullName={user?.fullName ?? null}
        showMenuToggle={Boolean(user && !mustChangePassword)}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((p) => !p)}
        onSignOut={signOut}
      />
      {loading ? (
        <main className="mx-auto max-w-6xl p-6"><div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" /></main>
      ) : !user ? (
        <AdminSignInNotice />
      ) : mustChangePassword ? (
        <main className="px-4 py-12"><AdminForcePasswordForm onCompleted={reload} /></main>
      ) : (
        <AdminWorkspace pathname={pathname} drawerOpen={drawerOpen} onCloseDrawer={() => setDrawerOpen(false)}>
          {children}
        </AdminWorkspace>
      )}
    </div>
  );
}
