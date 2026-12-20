import { Download, ExternalLink, FileText, FlaskConical } from 'lucide-react';
import Link from 'next/link';

const SAMPLE_PDF_URL = '/assets/aistudio/05_1285e62f.pdf';

function SampleCatalogMeta() {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#C23B00]/10 text-[#C23B00] dark:bg-[#FF8B00]/15 dark:text-[#FF8B00]">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">نموذج فعلي لملفات الكتالوج التي ترفع على المنصة</p>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          شركة القمة الدولية لقطع غيار السيارات — قائمة الأسعار (<span className="font-mono-digits" dir="ltr">16/04/2026</span>)
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
          <span>الملف: <code className="font-mono-digits text-slate-700 dark:text-slate-200" dir="ltr">05_1285e62f.pdf</code></span>
          <span>الصفحات: <span className="font-mono-digits font-medium text-slate-700 dark:text-slate-200">163</span></span>
          <span>الأعمدة: رقم الصنف، المادة، الشركة، نقدي، مصرف</span>
        </div>
        <p className="text-[11px] text-slate-400 dark:text-slate-500" dir="ltr">{SAMPLE_PDF_URL}</p>
      </div>
    </div>
  );
}

function SampleCatalogActions() {
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      <Link
        href="/extraction-lab?sample=05"
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C23B00] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950"
      >
        <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
        تشغيل في مختبر الاستخراج
      </Link>
      <a
        href={SAMPLE_PDF_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#C23B00] hover:text-[#C23B00] dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-200 dark:hover:border-[#FF8B00] dark:hover:text-[#FF8B00]"
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        فتح العينة (PDF)
      </a>
      <a
        href={SAMPLE_PDF_URL}
        download="05_1285e62f.pdf"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#C23B00] hover:text-[#C23B00] dark:border-[#2a3038] dark:bg-[#131619] dark:text-slate-200 dark:hover:border-[#FF8B00] dark:hover:text-[#FF8B00]"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        تحميل الملف
      </a>
    </div>
  );
}

export function SampleCatalogSection() {
  return (
    <section aria-label="عينة ملفات الكتالوج المرفوعة" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">عينة ملفات الكتالوج المرفوعة</h2>
        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          مرجع للمستخدمين والمطورين
        </span>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2a3038] dark:bg-[#1b1f24]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SampleCatalogMeta />
          <SampleCatalogActions />
        </div>
      </div>
    </section>
  );
}
