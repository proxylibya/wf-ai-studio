import {
  extractBaseCarModel,
  extractLibyanCarAndNotes,
  normalizeYearRangeText,
} from '../../../shared/libyan-car-catalog';

export function splitCarModelFromName(
  rawName: string,
  explicitCarModel?: string,
): { itemName: string; carModel: string | null } {
  const itemName = normalizeYearRangeText(rawName.replace(/\s+/g, ' ').trim());
  const explicit = explicitCarModel?.replace(/\s+/g, ' ').trim() ?? '';
  if (explicit.length > 0) {
    const cleanBase = extractBaseCarModel(explicit);
    return { itemName, carModel: cleanBase || explicit };
  }
  const detected = extractLibyanCarAndNotes(itemName);
  return {
    itemName,
    carModel: detected.baseCarModel || null,
  };
}
