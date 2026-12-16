import { normalizeDigitsAndSpaces } from './text-quality';

type TargetBucket =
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
  { bucket: 'ignore', patterns: [/^م$/i, /^no\.?$/i, /^#$/] },
  { bucket: 'compoundTypeCountry', patterns: [/الشركة\s*\/\s*البلد/, /النوع\s*\/\s*البلد/] },
  {
    bucket: 'price',
    patterns: [
      /سعر/,
      /نقدي/,
      /مصرف/,
      /جملة/,
      /قطعة/,
      /خاص/,
      /cash/i,
      /price/i,
      /bank/i,
    ],
  },
  {
    bucket: 'originalNumber',
    patterns: [/الرقم\s*الأصل/, /رقم\s*أصل/, /رقم\s*القطعة/, /original/i, /\boem\b/i],
  },
  {
    bucket: 'itemNumber',
    patterns: [/رقم\s*الصنف/, /كود\s*الصنف/, /item\s*no/i, /^item$/i, /^code$/i],
  },
  {
    bucket: 'itemName',
    patterns: [/اسم\s*الصنف/, /البيان/, /المادة/, /الصنف/, /item\s*name/i, /^name$/i],
  },
  {
    bucket: 'carModel',
    patterns: [/موديل/, /السيارة/, /model/i, /car/i],
  },
  {
    bucket: 'type',
    patterns: [/النوع/, /الانواع/, /الانو/, /الشركة/, /الماركة/, /البلد/, /^ع$/, /type/i, /brand/i],
  },
];

function classifyHeaderCell(rawCell: string): TargetBucket | null {
  const cell = normalizeDigitsAndSpaces(rawCell).replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه');
  if (cell.length === 0) return null;
  for (const rule of EXACT_RULES) {
    if (rule.patterns.some((p) => p.test(normalizeDigitsAndSpaces(rawCell)) || p.test(cell))) {
      return rule.bucket;
    }
  }
  return null;
}

export function detectHeaderInRows(rows: string[][]): HeaderMatch | null {
  const scanLimit = Math.min(rows.length, 10);
  for (let r = 0; r < scanLimit; r += 1) {
    const row = rows[r];
    if (!row || row.length < 2) continue;
    const bindings: ColumnBinding[] = [];
    let matchedCount = 0;
    for (let c = 0; c < row.length; c += 1) {
      const label = normalizeDigitsAndSpaces(row[c] ?? '');
      const bucket = classifyHeaderCell(label);
      if (bucket) {
        bindings.push({ index: c, bucket, headerLabel: label });
        if (bucket !== 'ignore') matchedCount += 1;
      } else {
        bindings.push({ index: c, bucket: 'ignore', headerLabel: label });
      }
    }
    const hasNameOrItem = bindings.some((b) => b.bucket === 'itemName' || b.bucket === 'itemNumber');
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
