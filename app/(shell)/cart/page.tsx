'use client';

import { AlertTriangle } from 'lucide-react';
import { CartTable } from '../../../components/cart/CartTable';
import { AuthRequiredNotice } from '../../../components/catalogs/AuthRequiredNotice';
import { useCart } from '../../../hooks/use-cart';
import { LIMITS } from '../../../shared/constants';

function CartHeader({ count }: { count: number }) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">سلة المشتريات</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          قائمة حفظ شخصية للقطع التي تريد الرجوع إليها. لا شراء ولا كمية.
        </p>
      </div>
      <div className="shrink-0 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-200">
        <span className="font-mono-digits" dir="ltr">{count} / {LIMITS.CART_MAX}</span>
      </div>
    </header>
  );
}

function CartFullBanner() {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-semibold">سلة المشتريات ممتلئة</p>
        <p className="text-xs opacity-90">الحد الأقصى 99 قطعة. أزل قطعة قبل إضافة أخرى.</p>
      </div>
    </div>
  );
}

export default function CartPage() {
  const { items, count, loading, authRequired, busyPartId, errorMsg, cartFullAlert, togglePart } = useCart('check-session');

  if (authRequired) return <AuthRequiredNotice title="سلة المشتريات" />;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <CartHeader count={count} />
      {cartFullAlert ? <CartFullBanner /> : null}
      {errorMsg ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          {errorMsg}
        </div>
      ) : null}
      <CartTable
        items={items}
        loading={loading}
        busyPartId={busyPartId}
        onRemove={(partId) => { void togglePart(partId, true); }}
      />
    </div>
  );
}
