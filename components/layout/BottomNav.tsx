'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FolderOpen, Home, Menu, Search, Upload } from 'lucide-react';
import { useBottomNavVisible } from '../../hooks/use-bottom-nav-visible';

export interface BottomNavProps {
  isAuthenticated: boolean;
  onOpenDrawer: () => void;
}

const ITEM_CLASS = 'flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium';

export function BottomNav({ isAuthenticated, onOpenDrawer }: BottomNavProps) {
  const pathname = usePathname();
  const visible = useBottomNavVisible();
  const uploadHref = isAuthenticated ? '/upload' : '/sign-in';
  const filesHref = isAuthenticated ? '/my-files' : '/sign-in';

  return (
    <nav
      aria-label="التنقل السفلي"
      className={`fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-2 transition-transform duration-[220ms] dark:border-[#2a3038] dark:bg-[#1b1f24] lg:hidden ${
        visible ? 'translate-y-0' : 'translate-y-full'
      }`}
    >
      <Link href="/" className={`${ITEM_CLASS} ${pathname === '/' ? 'text-[#C23B00] dark:text-[#FF8B00]' : 'text-slate-600 dark:text-slate-300'}`}>
        <Home className="h-5 w-5" aria-hidden="true" />
        <span>الرئيسية</span>
      </Link>
      <Link href={uploadHref} className={`${ITEM_CLASS} ${pathname === '/upload' ? 'text-[#C23B00] dark:text-[#FF8B00]' : 'text-slate-600 dark:text-slate-300'}`}>
        <Upload className="h-5 w-5" aria-hidden="true" />
        <span>رفع كتالوج</span>
      </Link>
      <Link href="/search" className="inline-flex -mt-4 h-12 items-center gap-1.5 rounded-full bg-[#C23B00] px-4 text-xs font-semibold text-white shadow-md hover:bg-[#a83300] dark:bg-[#D9480F]">
        <Search className="h-4 w-4" aria-hidden="true" />
        <span>بحث</span>
      </Link>
      <Link href={filesHref} className={`${ITEM_CLASS} ${pathname === '/my-files' ? 'text-[#C23B00] dark:text-[#FF8B00]' : 'text-slate-600 dark:text-slate-300'}`}>
        <FolderOpen className="h-5 w-5" aria-hidden="true" />
        <span>ملفاتي</span>
      </Link>
      <button type="button" onClick={onOpenDrawer} className={`${ITEM_CLASS} text-slate-600 dark:text-slate-300`}>
        <Menu className="h-5 w-5" aria-hidden="true" />
        <span>المزيد</span>
      </button>
    </nav>
  );
}
