'use client';

import type { BaselineComparisonDto, ExtractionMetricsDto } from '../../shared/contracts/index';

function MetricCard(props: { label: string; value: string; delta?: React.ReactNode; tone?: 'neutral' | 'good' | 'warn' }) {
  const toneClass =
    props.tone === 'good'
      ? 'text-emerald-700 dark:text-emerald-400'
      : props.tone === 'warn'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-slate-900 dark:text-slate-100';
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{props.label}</p>
      <p className={`font-mono-digits mt-1 text-end text-xl font-bold ${toneClass}`} dir="ltr">{props.value}</p>
      {props.delta ? <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{props.delta}</p> : null}
    </div>
  );
}

function buildMetricItems(m: ExtractionMetricsDto, b: BaselineComparisonDto | null, durationMs: number) {
  const pct = (n: number) => (m.totalRows > 0 ? Math.round((n / m.totalRows) * 100) : 0);
  const v1 = (prev: number, sharePct?: number) => (
    <span className="inline-flex flex-wrap items-center gap-1">
      {sharePct !== undefined ? <><span dir="ltr">{sharePct}%</span><span>·</span></> : null}
      <span>كان في <span dir="ltr">V1</span>: <span className="font-mono-digits" dir="ltr">{prev}</span></span>
    </span>
  );
  return [
    { label: 'إجمالي الصفوف', value: String(m.totalRows), delta: b ? v1(b.totalRows) : `${m.totalPages} صفحة`, tone: 'neutral' as const },
    { label: 'بدون رقم صنف', value: String(m.missingItemNumber), delta: b ? v1(b.missingItemNumber) : <>نظيفة: <span dir="ltr">{pct(m.cleanRows)}%</span></>, tone: m.missingItemNumber === 0 ? 'good' as const : 'warn' as const },
    { label: 'أرقام أصلية (OEM)', value: String(m.withOriginalNumber), delta: b ? v1(b.withOriginalNumber, pct(m.withOriginalNumber)) : <span dir="ltr">{pct(m.withOriginalNumber)}%</span>, tone: m.withOriginalNumber > 0 ? 'good' as const : 'warn' as const },
    { label: 'موديلات السيارات', value: String(m.withCarModel), delta: b ? v1(b.withCarModel, pct(m.withCarModel)) : <span dir="ltr">{pct(m.withCarModel)}%</span>, tone: m.withCarModel > 0 ? 'good' as const : 'warn' as const },
    { label: 'سطور مدموجة', value: String(m.mergedRows), delta: `شذوذ أسعار: ${m.priceAnomalies}`, tone: 'neutral' as const },
    { label: 'الثقة / الزمن', value: `${Math.round(m.averageConfidence * 100)}%`, delta: `${(durationMs / 1000).toFixed(2)} ثانية`, tone: m.averageConfidence >= 0.78 ? 'good' as const : 'warn' as const },
  ];
}

export function LabMetricsStrip({ metrics, baseline, durationMs }: { metrics: ExtractionMetricsDto; baseline: BaselineComparisonDto | null; durationMs: number }) {
  const items = buildMetricItems(metrics, baseline, durationMs);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((item) => <MetricCard key={item.label} label={item.label} value={item.value} delta={item.delta} tone={item.tone} />)}
    </div>
  );
}
