'use client';

import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';

export interface CartButtonProps {
  viewer: 'guest' | 'merchant';
  partName: string;
  bookmarked?: boolean;
  busy?: boolean;
  onSelect?: () => void;
}

export function CartButton({ viewer, partName, bookmarked = false, busy = false, onSelect }: CartButtonProps) {
  const baseCls =
    'inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent transition-colors disabled:opacity-50';
  const addCls = `${baseCls} text-[#C23B00] hover:border-orange-200 hover:bg-orange-50 dark:text-[#FF8B00] dark:hover:border-orange-900/60 dark:hover:bg-[#2a211b]`;
  const removeCls = `${baseCls} text-red-600 hover:border-red-200 hover:bg-red-50 dark:text-red-400 dark:hover:border-red-900/60 dark:hover:bg-red-950/30`;

  if (viewer === 'guest') {
    return (
      <Link href="/sign-in" aria-label={`إضافة ${partName} إلى السلة`} title="سجل الدخول للإضافة إلى السلة" className={addCls}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={onSelect}
      aria-label={bookmarked ? `إزالة ${partName} من السلة` : `إضافة ${partName} إلى السلة`}
      title={bookmarked ? 'إزالة من السلة' : 'إضافة إلى السلة'}
      className={bookmarked ? removeCls : addCls}
    >
      {bookmarked ? <Trash2 className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
