'use client';

import { formatPriceDisplay } from '../../shared/format';

export interface PriceCellProps {
  pricePrimary: string | null;
  priceSecondaryAmount: string | null;
  priceSecondaryLabel: string | null;
}

export function PriceCell({
  pricePrimary,
  priceSecondaryAmount,
  priceSecondaryLabel,
}: PriceCellProps) {
  const formattedPrimary = formatPriceDisplay(pricePrimary);
  const hasPrimary = pricePrimary !== null && formattedPrimary !== 'بدون سعر';

  if (!hasPrimary) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">بدون سعر</span>;
  }

  return (
    <div className="inline-flex flex-col items-start">
      <span className="font-mono-digits font-bold text-slate-900 dark:text-slate-100" dir="ltr">
        {formattedPrimary}
      </span>
      {priceSecondaryAmount ? (
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {priceSecondaryLabel ? `${priceSecondaryLabel} ` : ''}
          <span className="font-mono-digits" dir="ltr">
            {formatPriceDisplay(priceSecondaryAmount)}
          </span>
        </span>
      ) : null}
    </div>
  );
}
