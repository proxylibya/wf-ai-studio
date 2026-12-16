const CAR_MAKES = [
  'تويوتا',
  'هيونداي',
  'هونداي',
  'كيا',
  'نيسان',
  'ميتسوبيشي',
  'هوندا',
  'شفروليه',
  'شيفروليه',
  'فورد',
  'مرسيدس',
  'بي ام دبليو',
  'فولكس واجن',
  'مازدا',
  'سوزوكي',
  'ايسوزو',
  'اوبل',
  'بيجو',
  'رينو',
  'جيب',
  'دودج',
  'لكزس',
  'Toyota',
  'Hyundai',
  'Kia',
  'Nissan',
  'Mitsubishi',
  'Honda',
  'Chevrolet',
  'Ford',
  'Mercedes',
  'BMW',
  'Mazda',
  'Suzuki',
  'Isuzu',
];

const CAR_MODELS = [
  'لاند كروزر',
  'راف 4',
  'سي ار في',
  'سانتا في',
  'كورولا',
  'كامري',
  'هايلوكس',
  'يارس',
  'برادو',
  'النترا',
  'سوناتا',
  'توسان',
  'اكسنت',
  'سانتافي',
  'سيراتو',
  'سبورتاج',
  'اوبتيما',
  'سورينتو',
  'بيكانتو',
  'ريو',
  'صني',
  'التيما',
  'باترول',
  'لانسر',
  'باجيرو',
  'سيفيك',
  'اكورد',
  'اوبترا',
  'كروز',
  'افيو',
  'Land Cruiser',
  'Corolla',
  'Camry',
  'Hilux',
  'Yaris',
  'Elantra',
  'Sonata',
  'Tucson',
  'Accent',
  'Cerato',
  'Sportage',
  'Sunny',
  'Altima',
  'Lancer',
  'Civic',
  'Accord',
];

const SORTED_MAKES = [...CAR_MAKES].sort((a, b) => b.length - a.length);
const SORTED_MODELS = [...CAR_MODELS].sort((a, b) => b.length - a.length);

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatchedToken(text: string, tokens: string[]): string | null {
  for (const token of tokens) {
    const re = new RegExp(`(^|\\s)${escapeRegex(token)}($|\\s)`, 'i');
    const m = re.exec(text);
    if (m) return m[0].trim();
  }
  return null;
}

function removeMatchedToken(text: string, token: string): string {
  const re = new RegExp(`(^|\\s)${escapeRegex(token)}(?=\\s|$)`, 'i');
  return text.replace(re, ' ').replace(/\s+/g, ' ').trim();
}

export function splitCarModelFromName(
  rawName: string,
  explicitCarModel?: string,
): { itemName: string; carModel: string | null } {
  const cleanedName = rawName.replace(/\s+/g, ' ').trim();
  const explicit = explicitCarModel?.replace(/\s+/g, ' ').trim() ?? '';
  if (explicit.length > 0) {
    return { itemName: cleanedName, carModel: explicit };
  }

  let workingName = cleanedName;
  const matchedMake = findMatchedToken(workingName, SORTED_MAKES);
  if (matchedMake) workingName = removeMatchedToken(workingName, matchedMake);

  const matchedModel = findMatchedToken(workingName, SORTED_MODELS);
  if (matchedModel) workingName = removeMatchedToken(workingName, matchedModel);

  const combinedModel = [matchedMake, matchedModel].filter((v): v is string => Boolean(v)).join(' ').trim();
  if (!combinedModel) {
    return { itemName: cleanedName, carModel: null };
  }
  const finalName = workingName.replace(/^[-–—/\s]+|[-–—/\s]+$/g, '').trim();
  return {
    itemName: finalName.length > 0 ? finalName : cleanedName,
    carModel: combinedModel,
  };
}
