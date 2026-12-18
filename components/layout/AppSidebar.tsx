'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, ChevronsLeft, ChevronsRight, FolderOpen, Home, Search, ShoppingCart, Upload, User, X } from 'lucide-react';
import { FOOTER_LINKS, resolveNavHref, SIDEBAR_NAV_ITEMS, type SidebarNavItem } from './nav-items';

export interface AppSidebarProps {
  isAuthenticated: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

function NavIcon({ itemKey }: { itemKey: SidebarNavItem['key'] }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (itemKey) {
    case 'home': return <Home className={cls} aria-hidden="true" />;
    case 'search': return <Search className={cls} aria-hidden="true" />;
    case 'catalogs': return <BookOpen className={cls} aria-hidden="true" />;
    case 'upload': return <Upload className={cls} aria-hidden="true" />;
    case 'my-files': return <FolderOpen className={cls} aria-hidden="true" />;
    case 'cart': return <ShoppingCart className={cls} aria-hidden="true" />;
    case 'profile': return <User className={cls} aria-hidden="true" />;
  }
}

function SidebarLinks({ pathname, isAuthenticated, collapsed, onNavigate }: { pathname: string; isAuthenticated: boolean; collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="القائمة الرئيسية" className="flex-1 space-y-1 p-2.5">
      {SIDEBAR_NAV_ITEMS.map((item) => {
        const active = pathname === item.href;
        const href = resolveNavHref(item, isAuthenticated);
        return (
          <Link
            key={item.key}
            href={href}
            {...(onNavigate ? { onClick: onNavigate } : {})}
            title={collapsed ? item.label : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? 'border-s-2 border-[#C23B00] bg-orange-50 text-[#C23B00] dark:border-[#FF8B00] dark:bg-[#2a211b] dark:text-[#FF8B00]'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#252b33]'
            }`}
          >
            <NavIcon itemKey={item.key} />
            {!collapsed ? <span className="truncate">{item.label}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

function DrawerFooterLinks({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="border-t border-slate-200 p-3 dark:border-[#2a3038]">
      <nav aria-label="روابط المنصة" className="grid grid-cols-2 gap-2 text-xs">
        {FOOTER_LINKS.map((link) => (
          <Link key={link.href} href={link.href} onClick={onNavigate} className="rounded px-2 py-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#C23B00] dark:text-slate-300 dark:hover:bg-[#252b33] dark:hover:text-[#FF8B00]">
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function MobileSidebarDrawer({ pathname, isAuthenticated, mobileOpen, onCloseMobile }: { pathname: string; isAuthenticated: boolean; mobileOpen: boolean; onCloseMobile: () => void }) {
  if (!mobileOpen) return null;
  return (
    <div className="fixed inset-0 z-40 flex lg:hidden">
      <div className="fixed inset-0 bg-black/45" onClick={onCloseMobile} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-60 flex-col border-e border-slate-200 bg-white dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-[#2a3038]">
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">القائمة</span>
          <button type="button" onClick={onCloseMobile} aria-label="إغلاق القائمة" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#252b33]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <SidebarLinks pathname={pathname} isAuthenticated={isAuthenticated} collapsed={false} onNavigate={onCloseMobile} />
        <DrawerFooterLinks onNavigate={onCloseMobile} />
      </aside>
    </div>
  );
}

export function AppSidebar({ isAuthenticated, collapsed, mobileOpen, onToggleCollapse, onCloseMobile }: AppSidebarProps) {
  const pathname = usePathname();
  const widthClass = collapsed ? 'w-16' : 'w-60';

  return (
    <>
      <aside className={`hidden shrink-0 flex-col border-e border-slate-200 bg-white transition-[width] duration-200 dark:border-[#2a3038] dark:bg-[#1b1f24] lg:flex ${widthClass}`}>
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3 dark:border-[#2a3038]">
          {!collapsed ? <span className="px-1 text-sm font-bold text-slate-900 dark:text-slate-100">القائمة</span> : null}
          <button type="button" onClick={onToggleCollapse} aria-label={collapsed ? 'توسيع القائمة' : 'طي القائمة'} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#252b33]">
            {collapsed ? <ChevronsLeft className="h-4 w-4" aria-hidden="true" /> : <ChevronsRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
        <SidebarLinks pathname={pathname} isAuthenticated={isAuthenticated} collapsed={collapsed} />
      </aside>
      <MobileSidebarDrawer pathname={pathname} isAuthenticated={isAuthenticated} mobileOpen={mobileOpen} onCloseMobile={onCloseMobile} />
    </>
  );
}
