import type { ReactNode } from 'react';
import { ThemeToggle } from './ThemeToggle';

export interface BareLayoutProps {
  children: ReactNode;
  maxWidthClass?: string;
}

export function BareLayout({ children, maxWidthClass = 'max-w-[460px]' }: BareLayoutProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f8f9fa] px-4 py-8 text-slate-900 transition-colors dark:bg-[#131619] dark:text-slate-100">
      <div className={`w-full ${maxWidthClass}`}>
        <div className="mb-3 flex justify-end">
          <ThemeToggle />
        </div>
        <div className="w-full rounded-xl border border-slate-200 bg-white p-7 shadow-sm dark:border-[#2a3038] dark:bg-[#1b1f24] sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}
