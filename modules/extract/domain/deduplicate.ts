import type { NormalizedColumnRow } from './types';

function normKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildContentKey(catalogId: string, row: NormalizedColumnRow): string {
  const prices = row.priceCandidates.map((p) => normKey(p.rawValue)).join(',');
  return [
    catalogId,
    normKey(row.itemNumber),
    normKey(row.itemName),
    normKey(row.originalNumber),
    normKey(row.type),
    normKey(row.carModel),
    prices,
  ].join('|');
}

export function deduplicateRows(catalogId: string, rows: NormalizedColumnRow[]): NormalizedColumnRow[] {
  const seen = new Set<string>();
  const unique: NormalizedColumnRow[] = [];
  for (const row of rows) {
    const key = buildContentKey(catalogId, row);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
  }
  return unique;
}
