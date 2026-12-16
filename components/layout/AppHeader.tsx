'use client';

import Link from 'next/link';
import type { AuthUserSummary } from '../../shared/contracts/index';
import { AccountMenu } from './AccountMenu';
import { ThemeToggle } from './ThemeToggle';

export interface AppHeaderProps {
  user: AuthUserSummary | null;
  onSignOut: () => Promise<void>;
}

export function AppHeader({ user, onSignOut }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-[#2a3038] dark:bg-[#1b1f24] lg:px-6">
      <Link href="/" className="text-lg font-bold text-slate-900 dark:text-slate-100">
        منصة <span className="text-[#C23B00] dark:text-[#FF8B00]">وفر</span>
      </Link>
      <div className="flex items-center gap-2.5">
        <ThemeToggle />
        <AccountMenu user={user} onSignOut={onSignOut} />
      </div>
    </header>
  );
}
