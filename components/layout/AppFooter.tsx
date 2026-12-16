import Link from 'next/link';
import { FOOTER_LINKS } from './nav-items';

export function AppFooter() {
  return (
    <footer className="hidden h-14 items-center justify-between border-t border-slate-200 bg-white px-6 text-xs text-slate-500 dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-400 lg:flex">
      <span>منصة وفر — كتالوج قطع الغيار</span>
      <nav aria-label="روابط المنصة" className="flex items-center gap-5">
        {FOOTER_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="transition-colors hover:text-[#C23B00] dark:hover:text-[#FF8B00]">
            {link.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
