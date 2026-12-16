import type { PartFamilyKey } from '../../../shared/constants';

const FAMILY_RULES: Array<{ family: PartFamilyKey; keywords: string[] }> = [
  {
    family: 'brakes',
    keywords: ['فرامل', 'قماش', 'تيل', 'هوب', 'ديسك', 'سفايف', 'كاليبر', 'brake', 'pad', 'disc', 'rotor'],
  },
  {
    family: 'filters',
    keywords: ['فلتر', 'مصفاة', 'صفاية', 'filter'],
  },
  {
    family: 'batteries',
    keywords: ['بطارية', 'بطاريات', 'battery'],
  },
  {
    family: 'cooling',
    keywords: [
      'تبريد',
      'رديتر',
      'راديتر',
      'مبرد',
      'ثرموستات',
      'طرمبة ماء',
      'مضخة ماء',
      'water pump',
      'radiator',
      'cooling',
      'thermostat',
    ],
  },
  {
    family: 'suspension',
    keywords: [
      'تعليق',
      'مساعد',
      'مقص',
      'ركبة',
      'جوزة',
      'دودة',
      'ياي',
      'كبالن',
      'عكس',
      'رمان',
      'بيرنق',
      'shock',
      'strut',
      'suspension',
      'bearing',
      'ball joint',
    ],
  },
  {
    family: 'engine',
    keywords: [
      'محرك',
      'مكينة',
      'بوجي',
      'شمعات',
      'سير',
      'جنزير',
      'طرمبة',
      'بخاخ',
      'كازكيت',
      'بستن',
      'شنبر',
      'engine',
      'gasket',
      'piston',
      'spark',
      'belt',
    ],
  },
];

export function assignFamily(itemName: string, typeText: string = ''): PartFamilyKey {
  const haystack = `${itemName} ${typeText}`.toLowerCase();
  for (const rule of FAMILY_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw.toLowerCase()))) {
      return rule.family;
    }
  }
  return 'engine';
}
