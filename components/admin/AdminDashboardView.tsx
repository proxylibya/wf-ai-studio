'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAdminDashboard } from '../../lib/admin-client';
import type { AdminDashboardStatsDto } from '../../shared/contracts/index';

const QUICK_LINKS = [
  { href: '/admin/users', title: 'إدارة المستخدمين', desc: 'عرض، حظر، حذف منطقي، وضبط الحصص' },
  { href: '/admin/files', title: 'إدارة الملفات', desc: 'مراجعة الكتالوجات، الحذف، وإعادة المعالجة' },
  { href: '/admin/suppliers', title: 'الموردون', desc: 'إدارة الموردين ودمج التكرارات' },
  { href: '/admin/parts', title: 'القطع', desc: 'تعديل وإضافة القطع يدويا' },
  { href: '/admin/settings', title: 'الإعدادات', desc: 'بيانات التواصل ومفاتيح OTP' },
  { href: '/admin/contact-messages', title: 'رسائل التواصل', desc: 'مراجعة رسائل نموذج اتصل بنا' },
  { href: '/admin/audit-log', title: 'سجل النشاط', desc: 'مراجعة سجل عمليات الإدارة' },
] as const;

function StatsGrid({ stats, loading }: { stats: AdminDashboardStatsDto | null; loading: boolean }) {
  const cards = [
    { label: 'الحسابات النشطة', value: stats?.usersCount ?? 0 },
    { label: 'الملفات المكتملة', value: stats?.catalogsCount ?? 0 },
    { label: 'القطع المفهرسة', value: stats?.partsCount ?? 0 },
    { label: 'عمليات البحث', value: stats?.searchesCount ?? 0 },
    { label: 'الموردون', value: stats?.suppliersCount ?? 0 },
    { label: 'رسائل التواصل', value: stats?.contactMessagesCount ?? 0 },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#2a3038] dark:bg-[#1b1f24]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
          {loading ? (
            <div className="mt-2 h-7 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          ) : (
            <p className="font-mono-digits mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{card.value}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export function AdminDashboardView() {
  const [stats, setStats] = useState<AdminDashboardStatsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void fetchAdminDashboard()
      .then((res) => { if (res.ok) setStats(res.data); else setErrorMsg(res.error.message); })
      .catch(() => setErrorMsg('تعذر تحميل إحصائيات لوحة القيادة'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">لوحة القيادة</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">ملخص سريع لأرقام المنصة وأقسام الإدارة.</p>
      </div>
      {errorMsg ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{errorMsg}</div> : null}
      <StatsGrid stats={stats} loading={loading} />
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">الأقسام</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#C23B00] dark:border-[#2a3038] dark:bg-[#1b1f24] dark:hover:border-[#FF8B00]">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
