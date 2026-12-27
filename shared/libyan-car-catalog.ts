import { normalizeArabicKey } from './arabic-orthography';

export interface CarAndNotesResult {
  carModel: string;
  baseCarModel: string;
  yearRange: string;
  technicalNotes: string;
  remainingText: string;
}

const MAKE_PATTERNS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'هيونداي', regex: /(?:ه[يو]ونداي|هونداي|hyundai)/i },
  { canonical: 'كيا', regex: /(?:^|\s)كيا(?:\s|$)|\bkia\b/i },
  { canonical: 'تويوتا', regex: /(?:ت[يو]يوتا|تويوتا|toyota)/i },
  { canonical: 'نيسان', regex: /(?:نيسان|nissan)/i },
  { canonical: 'ميتسوبيشي', regex: /(?:متشي|ميتسوبيشي|متسوبيشي|mitsubishi)/i },
  { canonical: 'شيفروليه', regex: /(?:شفرليت|شفروليه|شيفروليه|شيفروليت|chevrolet)/i },
  { canonical: 'دايو', regex: /(?:^|\s)داو(?:\s|$)|دايو|daewoo/i },
  { canonical: 'سامسونج', regex: /(?:سامسونج|سامسونغ|samsung)/i },
  { canonical: 'مازدا', regex: /(?:مازدا|mazda)/i },
  { canonical: 'هوندا', regex: /(?:^|\s)هوندا(?:\s|$)|\bhonda\b/i },
  { canonical: 'فورد', regex: /(?:^|\s)فورد(?:\s|$)|\bford\b/i },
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
  { canonical: 'ايسوزو', regex: /(?:ايسوزو|isuzu)/i },
  { canonical: 'فولكس واجن', regex: /(?:فولكس\s*واجن|volkswagen|\bvw\b)/i },
  { canonical: 'دودج', regex: /(?:دودج|dodge)/i },
];

const MODEL_ENTRIES: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'لاندكروزر', regex: /لاند\s*كروز[ر]?|land\s*cruiser/i },
  { canonical: 'لبوة مفخرة', regex: /لبوة\s*مفخرة|مفخرة/i },
  { canonical: 'بقرة امريكية', regex: /بقرة\s*(?:امريكية|الدار)/i },
  { canonical: 'سانتافي', regex: /سنتافي[ةه]?|سانتافي[ةه]?|سنتفي/i },
  { canonical: 'النترا', regex: /النترا|لانترا|لانتر|elantra/i },
  { canonical: 'افانتي', regex: /افانتي|أفانتي/i },
  { canonical: 'سوناتا', regex: /سونات[اةه]|سيدوناتا|sonata/i },
  { canonical: 'توسان', regex: /توسان|توسكان|tucson/i },
  { canonical: 'ازيرا', regex: /ازير[اةه]|أزير[اةه]|ازير(?:\s|$|\+)/i },
  { canonical: 'اكسنت', regex: /اكسنت|أكسنت|كسنت|accent/i },
  { canonical: 'سيراتو', regex: /سيراتو|cerato/i },
  { canonical: 'سبورتاج', regex: /سبورتاج|سوبرتاج|sportage/i },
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
  { canonical: 'ريو', regex: /(?:^|\s)ريو(?:\s|$|\+)/i },
  { canonical: 'برايد', regex: /برايد/i },
  { canonical: 'سنتامو', regex: /سنتامو/i },
  { canonical: 'اوبترا', regex: /اوبترا|أوبترا|اوبتر/i },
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
  { canonical: 'كامري', regex: /كامري|عضلات|عضالت|camry/i },
  { canonical: 'كورولا', regex: /كارولا|كورولا|corolla/i },
  { canonical: 'هايلوكس', regex: /هايلوكس|هايلكس|hilux/i },
  { canonical: 'تندرا', regex: /تندرا/i },
  { canonical: 'فوررنر', regex: /فوررنر|فورينر/i },
  { canonical: 'افالون', regex: /افالون|أفالون|افلونة/i },
  { canonical: 'اوريون', regex: /اورين|أوريون/i },
  { canonical: 'بريفيا', regex: /بريفيا/i },
  { canonical: 'يارس', regex: /يارس|ياريس|yaris/i },
  { canonical: 'تاكوما', regex: /تاكوما/i },
  { canonical: 'سيينا', regex: /سيينا|سينا/i },
  { canonical: 'سيكويا', regex: /سيكويا/i },
  { canonical: 'برادو', regex: /برادو/i },
  { canonical: 'اف جيه', regex: /اف\s*جي|\bFJ\b/i },
  { canonical: 'هايس', regex: /هايس/i },
  { canonical: 'افنسيس', regex: /افنسيس/i },
  { canonical: 'راف 4', regex: /راف\s*4|\brav\s*4\b/i },
  { canonical: 'سرليون', regex: /سرليون/i },
  { canonical: 'ستارلت', regex: /ستارلت/i },
  { canonical: 'لانسر', regex: /لانسر|لانسير|lancer/i },
  { canonical: 'باجيرو', regex: /باجيرو/i },
  { canonical: 'كولت', regex: /قولد|كولت/i },
  { canonical: 'كاريزما', regex: /كاريزما/i },
  { canonical: 'سبيس ستار', regex: /سبيس\s*ستار/i },
  { canonical: 'مكسيما', regex: /مكسيما/i },
  { canonical: 'التيما', regex: /التيما|ألتيما|altima/i },
  { canonical: 'تيدا', regex: /تيدا/i },
  { canonical: 'صني', regex: /صني|sunny/i },
  { canonical: 'باترول', regex: /باترول/i },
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
  { canonical: 'اكورد', regex: /اكورد|أكورد|accord/i },
  { canonical: 'سيفيك', regex: /سيفيك|civic/i },
  { canonical: 'سي ار في', regex: /سي\s*ار\s*في|\bcr-?v\b/i },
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
  /\b\d+(?:\.\d+)?[*x×]\d+(?:[*x×]\d+)?\b/gi,
  /\b0\.(?:25|50|75)\b/g,
  /(?:^|\s)(?:يمين|يسار|امامي[ة]?|أمامي[ة]?|خلفي[ة]?|علوي[ة]?|سفلي[ة]?|طويل[ة]?|قصير[ة]?|كبير[ة]?|صغير[ة]?|بالقاعدة|طقم|سرية|سيرية|دفع\s*رباعي|توماتيك|عادي[ة]?|نافظة|بنزين[ة]?|بصمة|كروم|بلاستك|حديد|امريكي[ة]?|كندي[ة]?|استراليا|استيراد|بالقطعة|كامل[ة]?|فارغ|مجرحة|غليظ|رقيق|اسود|ابيض|بيج|اكحل|احمر|برتقالي)(?=\s|$)/g,
];

function cleanSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function normalizeYearRangeText(text: string): string {
  return text.replace(/\b(19[89]\d|20[0-3]\d)\s*([-])\s*(19[89]\d|20[0-3]\d)\b/g, (_m, a: string, sep: string, b: string) => {
    const n1 = Number(a);
    const n2 = Number(b);
    return n1 > n2 ? `${b}${sep}${a}` : `${a}${sep}${b}`;
  });
}

function extractSortedYearRange(text: string): string {
  const range = /\b(19[89]\d|20[0-3]\d)\s*[-/]\s*(19[89]\d|20[0-3]\d)\b/.exec(text);
  if (range?.[1] && range[2]) {
    const n1 = Number(range[1]);
    const n2 = Number(range[2]);
    return n1 <= n2 ? `${range[1]}-${range[2]}` : `${range[2]}-${range[1]}`;
  }
  const years = text.match(/\b(?:19[89]\d|20[0-3]\d)\b/g);
  if (!years || years.length === 0) return '';
  const nums = [...new Set(years.map(Number))].sort((a, b) => a - b);
  return nums.length === 1 ? String(nums[0]) : `${nums[0]}-${nums[nums.length - 1]}`;
}

export function extractBaseCarModel(rawModelOrText: string): string {
  const cleaned = cleanSpaces(
    rawModelOrText
      .replace(/\([^)]*(?:19|20)\d{2}[^)]*\)/g, '')
      .replace(/\b(?:19[89]\d|20[0-3]\d)(?:\s*[-/]\s*(?:19[89]\d|20[0-3]\d))?\b/g, ''),
  );
  if (!cleaned) return '';
  const firstSegment = cleaned.split(/\s*\+\s*/)[0]?.trim() ?? cleaned;
  const key = normalizeArabicKey(firstSegment);
  for (const entry of MODEL_ENTRIES) {
    if (entry.regex.test(firstSegment) || entry.regex.test(key)) return entry.canonical;
  }
  for (const entry of MAKE_PATTERNS) {
    if (entry.regex.test(firstSegment) || entry.regex.test(key)) return entry.canonical;
  }
  return firstSegment;
}

export function extractTechnicalNotes(text: string): string {
  const found: string[] = [];
  for (const pattern of TECH_NOTE_PATTERNS) {
    const matches = text.match(pattern);
    if (!matches) continue;
    for (const m of matches) {
      const clean = cleanSpaces(m);
      if (clean && !found.includes(clean)) found.push(clean);
    }
  }
  return found.slice(0, 6).join(' · ');
}

export function extractLibyanCarAndNotes(rawText: string): CarAndNotesResult {
  const cleaned = normalizeYearRangeText(cleanSpaces(rawText));
  if (!cleaned) return { carModel: '', baseCarModel: '', yearRange: '', technicalNotes: '', remainingText: '' };
  const normalizedKey = normalizeArabicKey(cleaned);
  const foundMakes = MAKE_PATTERNS.filter((e) => e.regex.test(cleaned) || e.regex.test(normalizedKey)).map((e) => e.canonical);
  const foundModels = MODEL_ENTRIES.filter((e) => e.regex.test(cleaned) || e.regex.test(normalizedKey)).map((e) => e.canonical);
  const yearRange = extractSortedYearRange(cleaned);
  const baseCarModel = [...new Set(foundModels)][0] ?? [...new Set(foundMakes)][0] ?? '';
  const displayParts = foundModels.length > 0 ? [...new Set(foundModels)].slice(0, 3) : [...new Set(foundMakes)].slice(0, 2);
  const carBase = displayParts.join(' + ');
  const carModel = carBase && yearRange ? `${carBase} (${yearRange})` : carBase;
  return { carModel, baseCarModel, yearRange, technicalNotes: extractTechnicalNotes(cleaned), remainingText: cleaned };
}
