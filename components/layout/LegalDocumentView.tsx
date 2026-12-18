import type { ReactNode } from 'react';
import Link from 'next/link';

export interface LegalSection {
  heading: string;
  paragraphs?: readonly string[];
  bullets?: readonly string[];
}

export interface LegalDocumentViewProps {
  title: string;
  sections: readonly LegalSection[];
}

export function DocumentFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <article className="space-y-5">
      <header className="space-y-1.5 border-b border-slate-200 pb-4 dark:border-[#2a3038]">
        <p className="text-sm font-bold text-[#C23B00] dark:text-[#FF8B00]">منصة وفر</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{title}</h1>
        {subtitle ? <p className="text-sm text-slate-600 dark:text-slate-400">{subtitle}</p> : null}
      </header>
      {children}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm dark:border-[#2a3038]">
        <Link href="/" className="font-semibold text-[#C23B00] hover:underline dark:text-[#FF8B00]">
          العودة إلى الرئيسية
        </Link>
        <Link href="/contact" className="font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100">
          اتصل بنا
        </Link>
      </footer>
    </article>
  );
}

function LegalSectionBlock({ section }: { section: LegalSection }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{section.heading}</h2>
      {section.paragraphs?.map((text) => (
        <p key={text} className="text-sm leading-7 text-slate-600 dark:text-slate-300">{text}</p>
      ))}
      {section.bullets ? (
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-7 text-slate-600 dark:text-slate-300">
          {section.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function LegalDocumentView({ title, sections }: LegalDocumentViewProps) {
  return (
    <DocumentFrame title={title}>
      <div className="space-y-5">
        {sections.map((section) => (
          <LegalSectionBlock key={section.heading} section={section} />
        ))}
      </div>
    </DocumentFrame>
  );
}
