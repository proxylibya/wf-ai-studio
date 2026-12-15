import type { Metadata } from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'وفر — Wafar',
  description: 'منصة كتالوجات قطع غيار السيارات في ليبيا — بحث وفهرسة كتالوجات الموردين',
  openGraph: {
    title: 'وفر — Wafar',
    description: 'منصة كتالوجات قطع غيار السيارات في ليبيا — بحث وفهرسة كتالوجات الموردين',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'وفر — Wafar',
    description: 'منصة كتالوجات قطع غيار السيارات في ليبيا — بحث وفهرسة كتالوجات الموردين',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
