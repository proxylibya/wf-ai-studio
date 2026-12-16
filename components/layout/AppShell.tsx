'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { fetchSessionInfo, requestSignOut } from '../../lib/auth-client';
import type { AuthUserSummary } from '../../shared/contracts/index';
import { AppFooter } from './AppFooter';
import { AppHeader } from './AppHeader';
import { AppSidebar } from './AppSidebar';
import { BottomNav } from './BottomNav';

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchSessionInfo().then((info) => { if (active && info) setUser(info.user); });
    return () => { active = false; };
  }, [pathname]);

  async function handleSignOut() {
    await requestSignOut('merchant');
    setUser(null);
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-[#f8f9fa] text-slate-900 transition-colors dark:bg-[#131619] dark:text-slate-100">
      <AppSidebar isAuthenticated={user !== null} collapsed={collapsed} mobileOpen={mobileOpen} onToggleCollapse={() => setCollapsed((p) => !p)} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader user={user} onSignOut={handleSignOut} />
        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-6">{children}</main>
        <AppFooter />
      </div>
      <BottomNav isAuthenticated={user !== null} onOpenDrawer={() => setMobileOpen(true)} />
    </div>
  );
}
