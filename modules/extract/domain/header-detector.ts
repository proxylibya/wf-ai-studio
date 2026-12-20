import { normalizeArabicSearchKey, normalizeDigitsAndSpaces } from './text-quality';

export type TargetBucket =
  | 'itemNumber'
  | 'itemName'
  | 'carModel'
  | 'originalNumber'
  | 'type'
  | 'price'
  | 'compoundTypeCountry'
  | 'ignore';

export interface ColumnBinding {
  index: number;
  bucket: TargetBucket;
  headerLabel: string;
}

export interface HeaderMatch {
  rowIndex: number;
  bindings: ColumnBinding[];
}

const EXACT_RULES: Array<{ bucket: TargetBucket; patterns: RegExp[] }> = [
  { bucket: 'ignore', patterns: [/^م$/i, /^no\.?$/i, /^#$/, /^رقم\s*متسلسل$/] },
  {
    bucket: 'compoundTypeCountry',
    patterns: [/الشركه\s*[/\\]\s*البلد/, /النوع\s*[/\\]\s*البلد/, /الشركة\s*[/\\]\s*البلد/],
  },
  {
    bucket: 'price',
    patterns: [
      /سعر\s*الخاص/,
      /سعر\s*البيع/,
      /سعر/,
      /نقدي/,
      /مصرف/,
      /جمله/,
      /قطعه/,
      /خاص/,
      /القيمه/,
      /cash/i,
      /price/i,
      /bank/i,
    ],
  },
  {
    bucket: 'originalNumber',
    patterns: [
      /الرقم\s*التجاري/,
      /رقم\s*تجاري/,
      /الرقم\s*الاصل/,
      /رقم\s*الاصل/,
      /رقم\s*اصل/,
      /الرقم\s*المرجعي/,
      /رقم\s*القطعه/,
      /original/i,
      /commercial/i,
      /\boem\b/i,
    ],
  },
  {
    bucket: 'itemNumber',
    patterns: [
      /رمز\s*الصنف/,
      /رقم\s*الصنف/,
      /كود\s*الصنف/,
      /رقم\s*الماده/,
      /item\s*no/i,
      /^item$/i,
      /^code$/i,
    ],
  },
  {
    bucket: 'itemName',
    patterns: [
      /اسم\s*الصنف/,
      /البيان/,
      /الماده/,
      /^الصنف$/,
      /الوصف\s*الفني/,
      /item\s*name/i,
      /^name$/i,
    ],
  },
  {
    bucket: 'carModel',
    patterns: [/موديل/, /السياره/, /model/i, /car/i],
  },
  {
    bucket: 'type',
    patterns: [/النوع/, /الانواع/, /الانو/, /الشركه/, /الماركه/, /البلد/, /^ع$/, /type/i, /brand/i],
  },
];

function normalizeHeaderKey(rawCell: string): string {
  return normalizeArabicSearchKey(rawCell)
    .replace(/\u0640/g, '')
    .replace(/\bاال/g, 'ال')
    .replace(/االصل/g, 'الاصل')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyHeaderCell(rawCell: string): TargetBucket | null {
  const rawClean = normalizeDigitsAndSpaces(rawCell);
  const key = normalizeHeaderKey(rawCell);
  if (key.length === 0) return null;
  for (const rule of EXACT_RULES) {
    if (rule.patterns.some((p) => p.test(key) || p.test(rawClean))) {
      return rule.bucket;
    }
  }
  return null;
}

export function buildBindingsFromLabels(labels: string[]): { bindings: ColumnBinding[]; matchedCount: number; hasNameOrItem: boolean } {
  const bindings: ColumnBinding[] = [];
  let matchedCount = 0;
  for (let c = 0; c < labels.length; c += 1) {
    const label = normalizeDigitsAndSpaces(labels[c] ?? '');
    const bucket = classifyHeaderCell(label);
    if (bucket) {
      bindings.push({ index: c, bucket, headerLabel: label });
      if (bucket !== 'ignore') matchedCount += 1;
    } else {
      bindings.push({ index: c, bucket: 'ignore', headerLabel: label });
    }
  }
  const hasNameOrItem = bindings.some((b) => b.bucket === 'itemName' || b.bucket === 'itemNumber');
  return { bindings, matchedCount, hasNameOrItem };
}

export function detectHeaderInRows(rows: string[][]): HeaderMatch | null {
  const scanLimit = Math.min(rows.length, 10);
  for (let r = 0; r < scanLimit; r += 1) {
    const row = rows[r];
    if (!row || row.length < 2) continue;
    const { bindings, matchedCount, hasNameOrItem } = buildBindingsFromLabels(row);
    if (matchedCount >= 2 && hasNameOrItem) {
      return { rowIndex: r, bindings };
    }
  }
  return null;
}

export function isRepeatedHeaderRow(row: string[], bindings: ColumnBinding[]): boolean {
  let matches = 0;
  let checked = 0;
  for (const binding of bindings) {
    if (binding.bucket === 'ignore' || !binding.headerLabel) continue;
    const cell = normalizeDigitsAndSpaces(row[binding.index] ?? '');
    if (!cell) continue;
    checked += 1;
    if (cell === binding.headerLabel || classifyHeaderCell(cell) === binding.bucket) {
      matches += 1;
    }
  }
  return checked >= 2 && matches >= Math.min(2, checked);
}
