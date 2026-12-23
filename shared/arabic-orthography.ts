const LAM_ALIF_SWAP_RULES: Array<[RegExp, string]> = [
  [/األ/g, 'الأ'],
  [/اإل/g, 'الإ'],
  [/اآل/g, 'الآ'],
  [/(^|[\s(+/"'«»])اال(?=[ء-ي])/g, '$1الا'],
  [/عضالت/g, 'عضلات'],
  [/الستيراد/g, 'لاستيراد'],
  [/أماىم|اماىم/g, 'أمامي'],
  [/خلقيه/g, 'خلفية'],
  [/سانتفي(?![ةه])/g, 'سانتافي'],
  [/سنتفيه/g, 'سنتافيه'],
  [/ازيير\s*ا/g, 'ازيرا'],
  [/أزيير\s*ا/g, 'أزيرا'],
  [/\bازير\s+ا(?=\s|$|\+)/g, 'ازيرا'],
  [/\bلانتر\s+ا(?=\s|$|\+)/g, 'النترا'],
  [/\bﻻنتر\s+ا(?=\s|$|\+)/g, 'النترا'],
  [/\bالانترا\b/g, 'النترا'],
  [/\bتراجي\s+ت\b/g, 'تراجيت'],
  [/\bهوندا\s+ي\b/g, 'هونداي'],
  [/\bكور\s+ي\b/g, 'كوري'],
  [/\bشفر\s+ليت\b/g, 'شفرليت'],
  [/\bصيني\s*ا?\b/g, 'صيني'],
  [/رادياتورى/g, 'رادياتوري'],
  [/كورى(?=\s|$|[.,/+\-)])/g, 'كوري'],
  [/باطنى(?=\s|$|[.,/+\-)])/g, 'باطني'],
  [/امامى(?=\s|$|[.,/+\-)])/g, 'امامي'],
  [/خلفى(?=\s|$|[.,/+\-)])/g, 'خلفي'],
  [/سفلى(?=\s|$|[.,/+\-)])/g, 'سفلي'],
  [/علوى(?=\s|$|[.,/+\-)])/g, 'علوي'],
  [/ملكوطى(?=\s|$|[.,/+\-)])/g, 'ملكوطي'],
];

const ARABIC_DIACRITICS_RE = /[\u064B-\u0652\u0670]/g;

export function fixArabicOrthography(value: string): string {
  if (!value) return '';
  let out = value;
  for (const [pattern, replacement] of LAM_ALIF_SWAP_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function normalizeArabicKey(value: string): string {
  return fixArabicOrthography(value)
    .trim()
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

const SYNONYM_GROUPS: string[][] = [
  ['رادياتور', 'رادياتوري', 'راديتر', 'رديتر', 'ردياتور', 'ردياتير', 'راديترماء'],
  ['سانتافي', 'سنتافي', 'سنتافيه', 'سانتافيه', 'سنتفي'],
  ['سوناتا', 'سوناته'],
  ['نيبرا', 'نوبيرا'],
  ['النترا', 'لانترا', 'اللنترا'],
  ['اوبتيما', 'اوبتما', 'اويتما'],
  ['اسكاتلة', 'اسكاطلة', 'اسكاتلا', 'اسكاطلا'],
  ['اتشبولة', 'اتشيبولة', 'تشبولة'],
  ['فرسيوني', 'فرسيون', 'كلتش', 'امبرياج'],
  ['شفرليت', 'شفروليه', 'شيفروليه', 'شيفروليت'],
  ['ازيرا', 'ازيره'],
  ['هايلوكس', 'هايلكس'],
  ['كورولا', 'كارولا'],
  ['بسطوني', 'بستن', 'بسطون', 'بسطونى'],
  ['مرميطة', 'مرميطه', 'شكمان', 'اكزوست'],
  ['عضلات', 'كامري'],
  ['فرامل', 'فرينو', 'فرينة', 'باطني'],
  ['شمعات', 'شماعي', 'بوجي', 'بواجي'],
];

const NORMALIZED_SYNONYM_MAP: Map<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const group of SYNONYM_GROUPS) {
    const keys = [...new Set(group.map((term) => normalizeArabicKey(term)))];
    for (const key of keys) {
      map.set(key, keys);
    }
  }
  return map;
})();

export function expandArabicTokenSynonyms(rawToken: string): string[] {
  const key = normalizeArabicKey(rawToken);
  if (!key) return [];
  const direct = NORMALIZED_SYNONYM_MAP.get(key);
  if (direct) return direct;
  if (key.length > 4 && key.startsWith('ال')) {
    const stripped = key.slice(2);
    const strippedGroup = NORMALIZED_SYNONYM_MAP.get(stripped);
    if (strippedGroup) {
      return [...new Set([key, ...strippedGroup])];
    }
  }
  return [key];
}

export function buildReversedOemVariant(code: string): string | null {
  const clean = code.trim().toUpperCase();
  const m = /^([A-Z0-9]{4,6})([-.])([A-Z0-9]{4,6})$/.exec(clean);
  if (!m?.[1] || !m[2] || !m[3]) return null;
  const leftDigits = /^\d{5}$/.test(m[1]);
  const rightDigits = /^\d{5}$/.test(m[3]);
  const leftAlpha = /[A-Z]/.test(m[1]);
  const rightAlpha = /[A-Z]/.test(m[3]);
  if ((leftDigits && rightAlpha) || (rightDigits && leftAlpha)) {
    return `${m[3]}${m[2]}${m[1]}`;
  }
  return null;
}
