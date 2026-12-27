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

const NON_PRICE_PREFIX_RE = /(?:رقم|رمز|كود|تسلسل|متسلسل|\bno\.?\b|\bcode\b|\bnum\b|\boem\b)/i;

const EXACT_RULES: Array<{ bucket: TargetBucket; patterns: RegExp[] }> = [
  {
    bucket: 'ignore',
    patterns: [/^م$/i, /^no\.?$/i, /^#$/, /^رقم\s*متسلسل$/, /^الوحده$/, /^الكميه$/, /^العبوه$/, /^ملاحظات$/],
  },
  {
    bucket: 'compoundTypeCountry',
    patterns: [/الشركه\s*[/\\]\s*البلد/, /النوع\s*[/\\]\s*البلد/, /الشركة\s*[/\\]\s*البلد/],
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
      /الرقم\s*القطعه/,
      /رقم\s*القطعه/,
      /رمز\s*القطعه/,
      /كود\s*القطعه/,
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
    bucket: 'price',
    patterns: [
      /سعر\s*الخاص/,
      /سعر\s*البيع/,
      /سعر\s*القطعه/,
      /سعر\s*الجمله/,
      /سعر\s*المفرق/,
      /سعر/,
      /نقدي/,
      /مصرف/,
      /^جمله$/,
      /^مفرق$/,
      /^خاص$/,
      /^قطعه$/,
      /^القيمه$/,
      /القيمه\s*الاجماليه/,
      /\bcash\b/i,
      /\bprice\b/i,
      /\bbank\b/i,
    ],
  },
  {
    bucket: 'itemName',
    patterns: [
      /اسم\s*الصنف/,
      /البيان/,
      /الينان/,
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
    .replace(/االصل/g, 'الاصل')
    .replace(/االص\s+ل/g, 'الاصل')
    .replace(/اال/g, 'ال')
    .replace(/الش\s+ك[ةه]|الش\s+رك[ةه]/g, 'الشركه')
    .replace(/الص\s+نف/g, 'الصنف')
    .replace(/الرق\s+م/g, 'الرقم')
    .replace(/الس\s+عر/g, 'السعر')
    .replace(/التج\s+اري/g, 'التجاري')
    .replace(/الم\s+اد[ةه]/g, 'الماده')
    .replace(/البي\s+ان/g, 'البيان')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyHeaderCell(rawCell: string): TargetBucket | null {
  const rawClean = normalizeDigitsAndSpaces(rawCell);
  const key = normalizeHeaderKey(rawCell);
  if (key.length === 0) return null;
  for (const rule of EXACT_RULES) {
    if (rule.bucket === 'price' && NON_PRICE_PREFIX_RE.test(key) && !/سعر/.test(key)) {
      continue;
    }
    if (rule.patterns.some((p) => p.test(key) || p.test(rawClean))) {
      return rule.bucket;
    }
  }
  return null;
}

function buildBindingsFromLabels(labels: string[]): { bindings: ColumnBinding[]; matchedCount: number; hasNameOrItem: boolean } {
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
  const scanLimit = Math.min(rows.length, 25);
  for (let r = 0; r < scanLimit; r += 1) {
    const row = rows[r];
    if (!row || row.length < 2) continue;
    const { bindings, matchedCount, hasNameOrItem } = buildBindingsFromLabels(row);
    if (matchedCount >= 2 && hasNameOrItem) {
      return { rowIndex: r, bindings };
    }
  }
  for (let r = 0; r < scanLimit - 1; r += 1) {
    const rowA = rows[r] ?? [];
    const rowB = rows[r + 1] ?? [];
    const maxLen = Math.max(rowA.length, rowB.length);
    if (maxLen < 2) continue;
    const merged = Array.from({ length: maxLen }, (_, c) =>
      `${rowA[c] ?? ''} ${rowB[c] ?? ''}`.trim(),
    );
    const { bindings, matchedCount, hasNameOrItem } = buildBindingsFromLabels(merged);
    if (matchedCount >= 2 && hasNameOrItem) {
      return { rowIndex: r + 1, bindings };
    }
  }
  return null;
}

const MIDDLE_OEM_SAMPLE_RE = /[A-Za-z0-9][A-Za-z0-9.*+/\-()]{2,}/;
const MIDDLE_ARABIC_RE = /[\u0600-\u06ff]/;
const MIDDLE_BRAND_ORIGIN_RE =
  /^(?:HI-?Q|ALSAFEER|كوري|كورية|تايوان|تايواني|صيني|صينية|اصلي|مستعمل|MOBIS|OEM|MIC|TAIWAN|KOREA|CHINA|JAPAN|AUTO\s*PLUS|AUTO-?Q|HANJIN|HAN[- ]?AUTO|DONGIL|DONG\s*NAM|HSC|BTX|DL|AA|NPR|KFM|GM|CTR|GMB|SKF|VALEO|KYB|BOSCH|DENSO|ZF|PHC|SGG|LSODS|MZ|MJ|LS|TODO|GT|JINBO|ISUMO|SOFTER|AHDM|KANG|KORS|TAW|Z-?PRO|KTF|ROYALINK|NOVOFLO|USK|PUMOR)$/i;
const MIDDLE_SHORT_LATIN_RE = /^[A-Za-z][A-Za-z0-9\s/-]{1,14}$/;

function classifyBlankMiddleSamples(samples: string[]): 'originalNumber' | 'type' | null {
  if (samples.length === 0) return null;
  let oemCount = 0;
  let brandCount = 0;
  for (const val of samples) {
    if (!MIDDLE_ARABIC_RE.test(val) && MIDDLE_OEM_SAMPLE_RE.test(val)) oemCount += 1;
    if (MIDDLE_BRAND_ORIGIN_RE.test(val) || MIDDLE_SHORT_LATIN_RE.test(val)) brandCount += 1;
  }
  const threshold = samples.length * 0.6;
  if (oemCount >= threshold && brandCount < threshold) return 'originalNumber';
  if (brandCount >= threshold) return 'type';
  if (oemCount >= threshold) return 'originalNumber';
  return null;
}

export function inferBlankMiddleColumns(
  bindings: ColumnBinding[],
  dataRows: string[][],
): ColumnBinding[] {
  const nameIdx = bindings.findIndex((b) => b.bucket === 'itemName');
  const priceIdx = bindings.findIndex((b) => b.bucket === 'price');
  if (nameIdx < 0 || priceIdx < 0 || Math.abs(priceIdx - nameIdx) <= 1) {
    return bindings;
  }
  const lo = Math.min(nameIdx, priceIdx);
  const hi = Math.max(nameIdx, priceIdx);
  return bindings.map((binding, idx) => {
    if (idx <= lo || idx >= hi || binding.headerLabel.trim() !== '' || binding.bucket !== 'ignore') {
      return binding;
    }
    const samples: string[] = [];
    for (const row of dataRows) {
      const cell = (row[binding.index] ?? '').trim();
      if (cell) samples.push(cell);
      if (samples.length >= 20) break;
    }
    const inferred = classifyBlankMiddleSamples(samples);
    return inferred ? { ...binding, bucket: inferred } : binding;
  });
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
