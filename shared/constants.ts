export const LIMITS = {
  MAX_FILE_BYTES: 104_857_600,
  MAX_FILE_DISPLAY: '100MB',
  MONTHLY_UPLOADS: 50,
  ACTIVE_CATALOGS: 300,
  ADMIN_MONTHLY_OVERRIDE: 500,
  ADMIN_ACTIVE_OVERRIDE: 1500,
  CART_MAX: 99,
  RETENTION_DAYS: 90,
  LOCK_MINUTES: 15,
  LOCK_MAX_ATTEMPTS: 5,
} as const;

export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;
export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

export const USER_ROLES = ['merchant', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['active', 'blocked'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const CATALOG_STATUSES = ['uploaded', 'processing', 'completed', 'failed'] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export const TASK_STATUSES = ['pending', 'running', 'succeeded', 'failed'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const OTP_PURPOSES = ['signup', 'password-reset'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const SESSION_SCOPES = ['merchant', 'admin'] as const;
export type SessionScope = (typeof SESSION_SCOPES)[number];

export const PART_FAMILIES = [
  { key: 'brakes', labelAr: 'فرامل' },
  { key: 'filters', labelAr: 'فلاتر' },
  { key: 'batteries', labelAr: 'بطاريات' },
  { key: 'cooling', labelAr: 'تبريد' },
  { key: 'engine', labelAr: 'محرك' },
  { key: 'suspension', labelAr: 'تعليق' },
] as const;
export type PartFamilyKey = (typeof PART_FAMILIES)[number]['key'];

export const PRICE_RANK = ['نقدي', 'قطعة'] as const;

export const TEXT_QUALITY_THRESHOLD = {
  MIN_VALID_CHARS: 20,
  MAX_GARBAGE_RATIO: 0.15,
  MIN_VALID_RATIO: 0.65,
  MAX_GARBLED_NON_ASCII_RATIO: 0.25,
} as const;

export const METADATA_SOURCES = [
  'header-fingerprint',
  'phone-match',
  'first-page-text',
  'header-image-ocr',
  'footer-scan',
  'pdf-info',
  'filename-fallback',
  'manual-override',
] as const;
export type MetadataSource = (typeof METADATA_SOURCES)[number];

export const METADATA_SOURCE_LABELS: Record<MetadataSource, string> = {
  'header-fingerprint': 'بصمة بانر الترويسة',
  'phone-match': 'مطابقة هاتف المورد',
  'first-page-text': 'نص الصفحة الأولى',
  'header-image-ocr': 'قراءة صورة الترويسة',
  'footer-scan': 'مسح التذييل المتكرر',
  'pdf-info': 'بيانات الملف الوصفية',
  'filename-fallback': 'اقتراح من اسم الملف',
  'manual-override': 'تعديل يدوي',
};

export const EXTRACTION_LIMITS = {
  MAX_PAGES: 1000,
  MAX_ROWS: 50_000,
  MAX_CLOUD_OCR_PAGES: 200,
  OCR_CONCURRENCY: 2,
  OCR_BATCH_SIZE: 10,
  OCR_PER_PAGE_BUDGET_MS: 12_000,
  MAX_OCR_DEADLINE_MS: 15 * 60_000,
} as const;

export const LIBYAN_CITIES = [
  'طرابلس',
  'بنغازي',
  'مصراتة',
  'البيضاء',
  'سبها',
  'الزاوية',
  'زليتن',
  'الخمس',
  'ترهونة',
  'غريان',
  'بني وليد',
  'سرت',
  'درنة',
  'طبرق',
  'المرج',
  'شحات',
  'إمساعد',
  'اجدابيا',
  'جالو',
  'الكفرة',
  'مرزق',
  'أوباري',
  'الزنتان',
  'نالوت',
  'صبراتة',
  'الجميل',
  'العزيزية',
  'القره بوللي',
  'تاجوراء',
  'مسلاتة',
  'ودان',
  'هون',
  'سوكنة',
  'براق',
  'رقدالين',
] as const;
