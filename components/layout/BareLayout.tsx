import type { ReactNode } from 'react';

export interface BareLayoutProps {
  children: ReactNode;
  maxWidthClass?: string;
}

export function BareLayout({ children, maxWidthClass = 'max-w-[460px]' }: BareLayoutProps) {
  return (
    <main className="min-h-screen bg-[#f4f5f7] px-4 py-10 text-slate-900 transition-colors dark:bg-[#131619] dark:text-slate-100 flex items-center justify-center">
      <div
        className={`w-full ${maxWidthClass} rounded-xl border border-slate-200 bg-white p-7 shadow-sm dark:border-[#2a3038] dark:bg-[#1b1f24] sm:p-8`}
      >
        {children}
      </div>
    </main>
  );
}
