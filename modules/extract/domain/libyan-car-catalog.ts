import { normalizeArabicSearchKey, normalizeDigitsAndSpaces } from './text-quality';

export interface CarAndNotesResult {
  carModel: string;
  yearRange: string;
  technicalNotes: string;
  remainingText: string;
}

const MAKE_PATTERNS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'هيونداي', regex: /(?:ه[يو]ونداي|هونداي|hyundai)/i },
  { canonical: 'كيا', regex: /(?:^|\s)كيا(?:\s|$)|kia/i },
  { canonical: 'تويوتا', regex: /(?:ت[يو]يوتا|تويوتا|toyota)/i },
  { canonical: 'نيسان', regex: /(?:نيسان|nissan)/i },
  { canonical: 'ميتسوبيشي', regex: /(?:متشي|ميتسوبيشي|متسوبيشي|mitsubishi)/i },
  { canonical: 'شيفروليه', regex: /(?:شفرليت|شفروليه|شيفروليه|شيفروليت|chevrolet)/i },
  { canonical: 'دايو', regex: /(?:^|\s)داو(?:\s|$)|دايو|daewoo/i },
  { canonical: 'سامسونج', regex: /(?:سامسونج|samsung)/i },
  { canonical: 'مازدا', regex: /(?:مازدا|mazda)/i },
  { canonical: 'هوندا', regex: /(?:^|\s)هوندا(?:\s|$)|honda/i },
  { canonical: 'فورد', regex: /(?:^|\s)فورد(?:\s|$)|ford/i },
  { canonical: 'مرسيدس', regex: /(?:مرسيدس|mercedes)/i },
  { canonical: 'بي ام دبليو', regex: /(?:بي\s*ام\s*دبليو|\bbmw\b)/i },
  { canonical: 'اوبل', regex: /(?:اوبل|أوبل|opel)/i },
  { canonical: 'سوزوكي', regex: /(?:سوزي|سوزوكي|suzuki)/i },
  { canonical: 'رينو', regex: /(?:رينو|renault)/i },
  { canonical: 'بيجو', regex: /(?:بيجو|peugeot)/i },
  { canonical: 'ستروين', regex: /(?:ستروين|سيتروين|citroen)/i },
  { canonical: 'جيب', regex: /(?:جيب|jeep)/i },
  { canonical: 'لكزس', regex: /(?:لكزس|لكزيس|lexus)/i },
  { canonical: 'انفينيتي', regex: /(?:انفينيتي|انفنتي|infiniti)/i },
  { canonical: 'كلايزر', regex: /(?:كلايزر|كرايسلر|chrysler)/i },
  { canonical: 'ايفكو', regex: /(?:ايفكو|iveco)/i },
];

const MODEL_ENTRIES: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'لاندكروزر', regex: /لاند\s*كروز[ر]?/i },
  { canonical: 'لبوة مفخرة', regex: /لبوة\s*مفخرة|مفخرة/i },
  { canonical: 'بقرة امريكية', regex: /بقرة\s*(?:امريكية|الدار)/i },
  { canonical: 'سانتافي', regex: /سنتافي[ةه]?|سانتافي[ةه]?/i },
  { canonical: 'النترا', regex: /النترا|لانترا|لانتر/i },
  { canonical: 'افانتي', regex: /افانتي|أفانتي/i },
  { canonical: 'سوناتا', regex: /سوناتا|سيدوناتا/i },
  { canonical: 'توسان', regex: /توسان|توسكان/i },
  { canonical: 'ازيرا', regex: /ازير[اةه]|أزير[اةه]|ازير(?:\s|$)/i },
  { canonical: 'اكسنت', regex: /اكسنت|أكسنت|كسنت/i },
  { canonical: 'سيراتو', regex: /سيراتو/i },
  { canonical: 'سبورتاج', regex: /سبورتاج|سوبرتاج/i },
  { canonical: 'اوبتيما', regex: /اوبتما|أوبتما|اوبتيما|اويتما/i },
  { canonical: 'سورينتو', regex: /سورينتو|سورينو|ستر\s*ينتو/i },
  { canonical: 'بيكانتو', regex: /بيكانتو/i },
  { canonical: 'كادينزا', regex: /كادينزا/i },
  { canonical: 'كرنفال', regex: /كرنفال|كارنيفال/i },
  { canonical: 'سيدونا', regex: /سيدونا/i },
  { canonical: 'كارنس', regex: /كارنس|كارنز/i },
  { canonical: 'ستاركس', regex: /ستاركس|ستاريكس/i },
  { canonical: 'ستاريا', regex: /ستاريا/i },
  { canonical: 'فيرنا', regex: /فيرنا|فيرس[ةا]/i },
  { canonical: 'فيراكروز', regex: /فيراكروز/i },
  { canonical: 'تراجيت', regex: /تراجيت/i },
  { canonical: 'ماتركس', regex: /ماتركس|ماتريكس/i },
  { canonical: 'جينسس', regex: /جينسس|جينسيس|جينيسس/i },
  { canonical: 'ايكوس', regex: /ايكوس|إيكوس/i },
  { canonical: 'بورتر', regex: /بورتر/i },
  { canonical: 'بونقو', regex: /بونقو|بونجو/i },
  { canonical: 'فرسان', regex: /فرسان/i },
  { canonical: 'بريجو', regex: /بريجو/i },
  { canonical: 'موهافي', regex: /موهافي/i },
  { canonical: 'فورتي', regex: /فورتي/i },
  { canonical: 'كريتا', regex: /كريتا/i },
  { canonical: 'كونا', regex: /كونا/i },
  { canonical: 'فيلوستر', regex: /فلست[ي]?ر|فولستر/i },
  { canonical: 'كليك', regex: /كليك/i },
  { canonical: 'اتوز', regex: /اتوز|أتوز/i },
  { canonical: 'فيستو', regex: /فيستو/i },
  { canonical: 'شوما', regex: /شوما/i },
  { canonical: 'سبكترا', regex: /سبكترا/i },
  { canonical: 'سول', regex: /(?:^|\s)سول(?:\s|$)/i },
  { canonical: 'سولتس', regex: /سولتس|سولنتس/i },
  { canonical: 'سيد', regex: /(?:^|\s)سيد(?:\s|$)/i },
  { canonical: 'بيقاس', regex: /بيقاس/i },
  { canonical: 'بلاسيد', regex: /بلاسيد|باليسيد|بلاسايد/i },
  { canonical: 'اوبرس', regex: /اوبرس|اوبيرس/i },
  { canonical: 'كيورس', regex: /كيورس|كوارس/i },
  { canonical: 'تيبرون', regex: /تيبرون|تيبرن/i },
  { canonical: 'فينو', regex: /فينو/i },
  { canonical: 'ريو', regex: /(?:^|\s)ريو(?:\s|$)/i },
  { canonical: 'برايد', regex: /برايد/i },
  { canonical: 'سنتامو', regex: /سنتامو/i },
  { canonical: 'شفرليت اوبترا', regex: /اوبترا|أوبترا|اوبتر/i },
  { canonical: 'كروز', regex: /كروز/i },
  { canonical: 'افيو', regex: /افيو|أفيو/i },
  { canonical: 'ماليبو', regex: /ماليبو/i },
  { canonical: 'كابتيفا', regex: /كبتيفيا|كابتيفا/i },
  { canonical: 'ابيكا', regex: /ابيكا|أبيكا/i },
  { canonical: 'جنترا', regex: /جنترا/i },
  { canonical: 'سبارك', regex: /سبارك/i },
  { canonical: 'سيلو', regex: /سيلو/i },
  { canonical: 'لانوس', regex: /لانوس/i },
  { canonical: 'نيبرا', regex: /نيبرا|نوبيرا/i },
  { canonical: 'كالوس', regex: /كالوس/i },
  { canonical: 'ماتيز', regex: /ماتيز/i },
  { canonical: 'ليقانزا', regex: /ليقانزا|ليفانزا/i },
  { canonical: 'تيكو', regex: /تيكو/i },
  { canonical: 'كامري', regex: /كامري/i },
  { canonical: 'كورولا', regex: /كارولا|كورولا/i },
  { canonical: 'هايلوكس', regex: /هايلوكس|هايلكس/i },
  { canonical: 'تندرا', regex: /تندرا/i },
  { canonical: 'فوررنر', regex: /فوررنر|فورينر/i },
  { canonical: 'افالون', regex: /افالون|أفالون|افلونة/i },
  { canonical: 'اوريون', regex: /اورين|أوريون/i },
  { canonical: 'بريفيا', regex: /بريفيا/i },
  { canonical: 'يارس', regex: /يارس|ياريس/i },
  { canonical: 'تاكوما', regex: /تاكوما/i },
  { canonical: 'سيينا', regex: /سيينا|سينا/i },
  { canonical: 'سيكويا', regex: /سيكويا/i },
  { canonical: 'برادو', regex: /برادو/i },
  { canonical: 'اف جيه', regex: /اف\s*جي|\bFJ\b/i },
  { canonical: 'هايس', regex: /هايس/i },
  { canonical: 'افنسيس', regex: /افنسيس/i },
  { canonical: 'سرليون', regex: /سرليون/i },
  { canonical: 'ستارلت', regex: /ستارلت/i },
  { canonical: 'لانسر', regex: /لانسر/i },
  { canonical: 'باجيرو', regex: /باجيرو/i },
  { canonical: 'كولت', regex: /قولد|كولت/i },
  { canonical: 'كاريزما', regex: /كاريزما/i },
  { canonical: 'سبيس ستار', regex: /سبيس\s*ستار/i },
  { canonical: 'مكسيما', regex: /مكسيما/i },
  { canonical: 'التيما', regex: /التيما|ألتيما/i },
  { canonical: 'تيدا', regex: /تيدا/i },
  { canonical: 'صني', regex: /صني/i },
  { canonical: 'نافارا', regex: /نافارا/i },
  { canonical: 'باثفندر', regex: /باتفندر|باثفندر/i },
  { canonical: 'ارمادا', regex: /ارمادا/i },
  { canonical: 'تيتان', regex: /تيتان/i },
  { canonical: 'ميكرا', regex: /ميكرا/i },
  { canonical: 'جوك', regex: /جوكي|جوك/i },
  { canonical: 'سنترا', regex: /سنترا/i },
  { canonical: 'روغ', regex: /روج/i },
  { canonical: 'تيرانو', regex: /تيرانو/i },
  { canonical: 'فرونتير', regex: /فرونتير/i },
  { canonical: 'اكورد', regex: /اكورد|أكورد/i },
  { canonical: 'سيفيك', regex: /سيفيك/i },
  { canonical: 'ستريم', regex: /ستريم/i },
  { canonical: 'فيوسن', regex: /فيوسن|فيوجن/i },
  { canonical: 'فوكس', regex: /فوكس|فوكوس/i },
  { canonical: 'استرا', regex: /استرا|أسترا/i },
  { canonical: 'فيكترا', regex: /فيكترا/i },
  { canonical: 'زافيرا', regex: /زافيرا/i },
  { canonical: 'كورسا', regex: /كورسا/i },
  { canonical: 'SM3', regex: /\bSM3\b/i },
  { canonical: 'SM5', regex: /\bSM5\b/i },
  { canonical: 'SM6', regex: /\bSM6\b/i },
  { canonical: 'SM7', regex: /\bSM7\b/i },
  { canonical: 'i10', regex: /\b[iI][\s-]?10\b/ },
  { canonical: 'i20', regex: /\b[iI][\s-]?20\b/ },
  { canonical: 'i30', regex: /\b[iI][\s-]?30\b/ },
  { canonical: 'i40', regex: /\b[iI][\s-]?40\b/ },
  { canonical: 'XG30', regex: /\bXG\s*30?\b/i },
  { canonical: 'H1', regex: /\bH1\b/i },
  { canonical: 'HD65', regex: /\bHD\s*(?:45|65|72|75)\b/i },
  { canonical: 'L200', regex: /\bL200\b/i },
];

const TECH_NOTE_PATTERNS: RegExp[] = [
  /\b(?:GDI|CRDI|ABS|STD|LH|RH|4WD|2WD|4X4|V6|V8|USA|OLD)\b/gi,
  /\b\d+(?:\.\d+)?[*×]\d+(?:[*×]\d+)?\b/g,
  /\b0\.(?:25|50|75)\b/g,
  /(?:^|\s)(?:يمين|يسار|امامي[ة]?|أمامي[ة]?|خلفي[ة]?|علوي[ة]?|سفلي[ة]?|طويل[ة]?|قصير[ة]?|كبير[ة]?|صغير[ة]?|بالقاعدة|طقم|سرية|سيرية|دفع\s*رباعي|توماتيك|عادي[ة]?|نافظة|بنزين[ة]?|بصمة|كروم|بلاستك|حديد|امريكي[ة]?|كندي[ة]?|استراليا|استيراد|بالقطعة|كامل[ة]?|فارغ|مجرحة|غليظ|رقيق|اسود|ابيض|بيج|اكحل|احمر|برتقالي)(?=\s|$)/g,
];

function extractYearRange(text: string): string {
  const range = /\b(19[89]\d|20[0-3]\d)\s*[-/]\s*(19[89]\d|20[0-3]\d)\b/.exec(text);
  if (range?.[1] && range[2]) return `${range[1]}-${range[2]}`;
  const years = text.match(/\b(?:19[89]\d|20[0-3]\d)\b/g);
  if (!years || years.length === 0) return '';
  const unique = [...new Set(years)];
  return unique.length === 1 ? (unique[0] ?? '') : `${unique[0]}-${unique[unique.length - 1]}`;
}

export function extractTechnicalNotes(text: string): string {
  const found: string[] = [];
  for (const pattern of TECH_NOTE_PATTERNS) {
    const matches = text.match(pattern);
    if (!matches) continue;
    for (const m of matches) {
      const clean = normalizeDigitsAndSpaces(m);
      if (clean && !found.includes(clean)) found.push(clean);
    }
  }
  return found.slice(0, 6).join(' · ');
}

export function extractLibyanCarAndNotes(rawText: string): CarAndNotesResult {
  const cleaned = normalizeDigitsAndSpaces(rawText);
  if (!cleaned) return { carModel: '', yearRange: '', technicalNotes: '', remainingText: '' };
  const normalizedKey = normalizeArabicSearchKey(cleaned);
  const foundMakes: string[] = [];
  for (const entry of MAKE_PATTERNS) {
    if (entry.regex.test(cleaned) || entry.regex.test(normalizedKey)) {
      if (!foundMakes.includes(entry.canonical)) foundMakes.push(entry.canonical);
    }
  }
  const foundModels: string[] = [];
  for (const entry of MODEL_ENTRIES) {
    if (entry.regex.test(cleaned) || entry.regex.test(normalizedKey)) {
      if (!foundModels.includes(entry.canonical)) foundModels.push(entry.canonical);
    }
  }
  const yearRange = extractYearRange(cleaned);
  const parts: string[] = [];
  if (foundMakes.length > 0 && foundModels.length === 0) parts.push(...foundMakes.slice(0, 2));
  else if (foundModels.length > 0) parts.push(...foundModels.slice(0, 3));
  const carBase = parts.join(' + ');
  const carModel = carBase && yearRange ? `${carBase} (${yearRange})` : carBase;
  const technicalNotes = extractTechnicalNotes(cleaned);
  return { carModel, yearRange, technicalNotes, remainingText: cleaned };
}
