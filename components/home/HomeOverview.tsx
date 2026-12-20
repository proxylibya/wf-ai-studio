'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, FileText, FolderOpen, Mail, Search, ShoppingCart, Upload, User, Users } from 'lucide-react';
import { useHomeOverview } from '../../hooks/use-home-overview';
import { PART_FAMILIES } from '../../shared/constants';
import { DestinationCard, FamilyCard, StatCard } from './HomeCards';
import { LatestCatalogsSection } from './LatestCatalogsSection';
import { SampleCatalogSection } from './SampleCatalogSection';

const DESTINATIONS = [
  { href: '/search', label: 'بحث وفر', icon: <Search className="h-4 w-4" aria-hidden="true" />, merchantOnly: false },
  { href: '/catalogs', label: 'الكتالوج', icon: <BookOpen className="h-4 w-4" aria-hidden="true" />, merchantOnly: false },
  { href: '/upload', label: 'رفع كتالوج', icon: <Upload className="h-4 w-4" aria-hidden="true" />, merchantOnly: true },
  { href: '/cart', label: 'السلة', icon: <ShoppingCart className="h-4 w-4" aria-hidden="true" />, merchantOnly: true },
  { href: '/my-files', label: 'ملفاتي', icon: <FolderOpen className="h-4 w-4" aria-hidden="true" />, merchantOnly: true },
  { href: '/profile', label: 'الملف الشخصي', icon: <User className="h-4 w-4" aria-hidden="true" />, merchantOnly: true },
  { href: '/contact', label: 'اتصل بنا', icon: <Mail className="h-4 w-4" aria-hidden="true" />, merchantOnly: false },
] as const;

function HeroSearchSection() {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState('');
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  return (
    <section className="space-y-4 border-b border-slate-200 pb-8 text-center dark:border-[#2a3038]">
      <h1 className="text-3xl font-bold text-[#C23B00] dark:text-[#FF8B00] sm:text-4xl">منصة وفر</h1>
      <p className="text-sm text-slate-600 dark:text-slate-300">كتالوج قطع الغيار الموحد لتجار ليبيا</p>
      <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="ابحث باسم الصنف أو رقمه أو الرقم الأصلي" aria-label="ابحث باسم الصنف أو رقمه أو الرقم الأصلي" className="w-full rounded-lg border border-slate-200 bg-white py-2.5 ps-10 pe-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-100 dark:focus:border-[#FF8B00]" />
        </div>
        <button type="submit" className="rounded-lg bg-[#C23B00] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950">بحث</button>
      </form>
    </section>
  );
}

export function HomeOverview() {
  const { overview, isAuthenticated, loading, error } = useHomeOverview();
  const stats = overview?.stats ?? { usersCount: 0, catalogsCount: 0, partsCount: 0, searchesCount: 0 };
  const families = overview?.families ?? PART_FAMILIES.map((f) => ({ key: f.key, labelAr: f.labelAr, count: 0 }));

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <HeroSearchSection />
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">{error}</div> : null}
      <section aria-label="الوجهات السريعة" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {DESTINATIONS.map((dest) => (
          <DestinationCard key={dest.href} href={dest.merchantOnly && !isAuthenticated ? '/sign-in' : dest.href} label={dest.label} icon={dest.icon} />
        ))}
      </section>
      <section aria-label="إحصائيات المنصة" className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-[#2a3038] dark:border-[#2a3038] dark:bg-[#1b1f24] md:grid-cols-4 md:divide-y-0 md:[&>*:not(:first-child)]:border-s md:[&>*:not(:first-child)]:border-slate-200 dark:md:[&>*:not(:first-child)]:border-[#2a3038]">
        <StatCard label="الحسابات" value={stats.usersCount} loading={loading} icon={<Users className="h-5 w-5" aria-hidden="true" />} />
        <StatCard label="الملفات" value={stats.catalogsCount} loading={loading} icon={<FileText className="h-5 w-5" aria-hidden="true" />} />
        <StatCard label="القطع" value={stats.partsCount} loading={loading} icon={<BookOpen className="h-5 w-5" aria-hidden="true" />} />
        <StatCard label="البحثات" value={stats.searchesCount} loading={loading} icon={<Search className="h-5 w-5" aria-hidden="true" />} />
      </section>
      <section aria-label="عائلات القطع" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {families.map((fam) => <FamilyCard key={fam.key} familyKey={fam.key} label={fam.labelAr} count={fam.count} loading={loading} />)}
      </section>
      <LatestCatalogsSection catalogs={overview?.latestCatalogs ?? []} loading={loading} />
      <SampleCatalogSection />
    </div>
  );
}
