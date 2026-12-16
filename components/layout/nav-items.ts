export interface SidebarNavItem {
  key: 'home' | 'search' | 'catalogs' | 'upload' | 'my-files' | 'cart' | 'profile';
  label: string;
  href: string;
  merchantOnly: boolean;
}

export const SIDEBAR_NAV_ITEMS: readonly SidebarNavItem[] = [
  { key: 'home', label: 'الرئيسية', href: '/', merchantOnly: false },
  { key: 'search', label: 'بحث وفر', href: '/search', merchantOnly: false },
  { key: 'catalogs', label: 'الكتالوج', href: '/catalogs', merchantOnly: false },
  { key: 'upload', label: 'رفع كتالوج', href: '/upload', merchantOnly: true },
  { key: 'my-files', label: 'ملفاتي', href: '/my-files', merchantOnly: true },
  { key: 'cart', label: 'السلة', href: '/cart', merchantOnly: true },
  { key: 'profile', label: 'الملف الشخصي', href: '/profile', merchantOnly: true },
] as const;

export const FOOTER_LINKS = [
  { label: 'اتصل بنا', href: '/contact' },
  { label: 'سياسة الخصوصية', href: '/privacy' },
  { label: 'شروط الاستخدام', href: '/terms' },
  { label: 'الأسئلة الشائعة', href: '/faq' },
] as const;

export function resolveNavHref(item: SidebarNavItem, isAuthenticated: boolean): string {
  if (item.merchantOnly && !isAuthenticated) {
    return '/sign-in';
  }
  return item.href;
}
