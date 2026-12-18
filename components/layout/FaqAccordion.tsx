'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { DocumentFrame } from './LegalDocumentView';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqAccordionProps {
  items: readonly FaqItem[];
}

function FaqRow({ item, open, onToggle }: { item: FaqItem; open: boolean; onToggle: () => void }) {
  return (
    <div className="border-b border-slate-200 last:border-b-0 dark:border-[#2a3038]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`faq-panel-${item.id}`}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 py-3.5 text-start text-sm font-semibold text-slate-900 transition-colors hover:text-[#C23B00] dark:text-slate-100 dark:hover:text-[#FF8B00]"
      >
        <span>{item.question}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 dark:text-slate-400 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div id={`faq-panel-${item.id}`} className="pb-4 text-sm leading-7 text-slate-600 dark:text-slate-300">
          {item.answer}
        </div>
      ) : null}
    </div>
  );
}

export function FaqAccordion({ items }: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  return (
    <DocumentFrame title="الأسئلة الشائعة" subtitle="أجوبة مختصرة عن أكثر ما يسأل عن المنصة.">
      <div>
        {items.map((item) => (
          <FaqRow
            key={item.id}
            item={item}
            open={openId === item.id}
            onToggle={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
          />
        ))}
      </div>
    </DocumentFrame>
  );
}
