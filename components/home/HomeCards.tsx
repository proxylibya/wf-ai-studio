'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  BatteryCharging,
  Cog,
  Disc,
  Filter,
  Gauge,
  Snowflake,
} from 'lucide-react';
import type { PartFamilyKey } from '../../shared/constants';

export function StatCard({
  label,
  value,
  icon,
  loading,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  loading?: boolean;
}) {
  return (
    <div className="flex items-center justify-center gap-3 px-4 py-4">
      <span className="text-[#C23B00] dark:text-[#FF8B00]">{icon}</span>
      {loading ? (
        <span className="h-6 w-14 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
      ) : (
        <span className="font-mono-digits text-2xl font-bold text-slate-900 dark:text-slate-100">
          {value}
        </span>
      )}
      <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
    </div>
  );
}

export function DestinationCard({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 transition-colors hover:border-[#C23B00] hover:text-[#C23B00] dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-100 dark:hover:border-[#FF8B00] dark:hover:text-[#FF8B00]"
    >
      <span className="text-[#C23B00] dark:text-[#FF8B00]">{icon}</span>
      <span className="whitespace-nowrap">{label}</span>
    </Link>
  );
}

function FamilyIcon({ familyKey }: { familyKey: PartFamilyKey }) {
  const cls = 'h-4 w-4 text-[#C23B00] dark:text-[#FF8B00]';
  switch (familyKey) {
    case 'brakes': return <Disc className={cls} aria-hidden="true" />;
    case 'filters': return <Filter className={cls} aria-hidden="true" />;
    case 'batteries': return <BatteryCharging className={cls} aria-hidden="true" />;
    case 'cooling': return <Snowflake className={cls} aria-hidden="true" />;
    case 'engine': return <Cog className={cls} aria-hidden="true" />;
    case 'suspension': return <Gauge className={cls} aria-hidden="true" />;
  }
}

export function FamilyCard({
  familyKey,
  label,
  count,
  loading,
}: {
  familyKey: PartFamilyKey;
  label: string;
  count: number;
  loading?: boolean;
}) {
  return (
    <Link
      href={`/search?family=${familyKey}`}
      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition-colors hover:border-[#C23B00] dark:border-[#2a3038] dark:bg-[#1b1f24] dark:hover:border-[#FF8B00]"
    >
      <span className="inline-flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
        <FamilyIcon familyKey={familyKey} />
        <span>{label}</span>
      </span>
      {loading ? (
        <span className="h-4 w-8 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
      ) : (
        <span className="font-mono-digits text-xs text-slate-500 dark:text-slate-400">
          {count}
        </span>
      )}
    </Link>
  );
}
