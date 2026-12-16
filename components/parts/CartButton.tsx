'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';

export interface CartButtonProps {
  viewer: 'guest' | 'merchant';
  partName: string;
  onSelect?: () => void;
}

export function CartButton({ viewer, partName, onSelect }: CartButtonProps) {
  const cls =
    'inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[#C23B00] transition-colors hover:border-orange-200 hover:bg-orange-50 dark:text-[#FF8B00] dark:hover:border-orange-900/60 dark:hover:bg-[#2a211b]';

  if (viewer === 'guest') {
    return (
      <Link href="/sign-in" aria-label={`إضافة ${partName} إلى السلة`} title="سجل الدخول للإضافة إلى السلة" className={cls}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <button type="button" onClick={onSelect} aria-label={`إضافة ${partName} إلى السلة`} title="إضافة إلى السلة" className={cls}>
      <Plus className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
