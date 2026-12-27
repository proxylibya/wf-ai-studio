import type { ExtractionFlagCode, LabRowDto } from '../../shared/contracts/index';

export type LabRowFilter =
  | 'all'
  | 'anomaly'
  | 'missing_item'
  | 'missing_oem'
  | 'missing_model'
  | 'missing_price'
  | 'merged'
  | 'low_confidence';

export const LAB_FILTERS: Array<{ key: LabRowFilter; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'anomaly', label: 'شذوذ' },
  { key: 'missing_item', label: 'بدون رقم صنف' },
  { key: 'missing_oem', label: 'بدون OEM' },
  { key: 'missing_model', label: 'بدون موديل' },
  { key: 'missing_price', label: 'بدون سعر' },
  { key: 'merged', label: 'مدموجة' },
  { key: 'low_confidence', label: 'ثقة منخفضة' },
];

export const FLAG_LABELS: Record<ExtractionFlagCode, string> = {
  MERGED_MULTILINE: 'سطور مدموجة',
  OEM_EXTRACTED_FROM_NAME: 'OEM مفكوك',
  INVALID_OEM_SPEC: 'مواصفة ليست OEM',
  MODEL_EXTRACTED_FROM_NAME: 'موديل مفكوك',
  TECHNICAL_NOTES_EXTRACTED: 'ملاحظات تقنية',
  MISSING_ITEM_NUMBER: 'ناقص رقم صنف',
  MISSING_OEM: 'ناقص OEM',
  MISSING_CAR_MODEL: 'ناقص موديل',
  MISSING_PRICE: 'ناقص سعر',
  ZERO_PRICE_IN_SOURCE: 'سعر صفري في المصدر',
  SUSPICIOUS_ZERO_OR_DUMMY_PRICE: 'سعر صفري/وهمي للمراجعة',
  PRICE_RATIO_ANOMALY: 'شذوذ نسبة السعر',
  FOREIGN_CURRENCY: 'عملة أجنبية',
  SUPPLIER_HEADER_IMAGE_ONLY: 'مورد بصورة',
  SUPPLIER_HEADER_PUA_GARBLED: 'ترويسة مشفرة',
  SUPPLIER_TITLE_REJECTED: 'تم رفض عنوان',
  LOW_CONFIDENCE: 'ثقة منخفضة',
};

const HARD_FLAGS = new Set<ExtractionFlagCode>([
  'MISSING_ITEM_NUMBER',
  'MISSING_PRICE',
  'INVALID_OEM_SPEC',
  'ZERO_PRICE_IN_SOURCE',
  'SUSPICIOUS_ZERO_OR_DUMMY_PRICE',
  'PRICE_RATIO_ANOMALY',
  'FOREIGN_CURRENCY',
  'LOW_CONFIDENCE',
]);

export function matchesLabFilter(row: LabRowDto, filter: LabRowFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'anomaly':
      return row.flags.some((f) => HARD_FLAGS.has(f));
    case 'missing_item':
      return !row.itemNumber;
    case 'missing_oem':
      return !row.originalNumber;
    case 'missing_model':
      return !row.carModel;
    case 'missing_price':
      return row.pricePrimary === null;
    case 'merged':
      return row.mergedLineCount > 1;
    case 'low_confidence':
      return row.flags.includes('LOW_CONFIDENCE');
  }
}

export function matchesLabQuery(row: LabRowDto, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    row.itemNumber.toLowerCase().includes(q) ||
    row.itemName.toLowerCase().includes(q) ||
    row.originalNumber.toLowerCase().includes(q) ||
    row.carModel.toLowerCase().includes(q) ||
    row.type.toLowerCase().includes(q) ||
    row.rawText.toLowerCase().includes(q)
  );
}
