import type { Metadata } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans_Arabic } from 'next/font/google';
import Script from 'next/script';
import './globals.css';

const arabicFont = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
  display: 'swap',
});

const monoFont = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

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
    <html lang="ar" dir="rtl" className={`${arabicFont.variable} ${monoFont.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
