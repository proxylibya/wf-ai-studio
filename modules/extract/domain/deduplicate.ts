import type { NormalizedColumnRow } from './types';

export function deduplicateRows(catalogId: string, rows: NormalizedColumnRow[]): NormalizedColumnRow[] {
  const seen = new Set<string>();
  const unique: NormalizedColumnRow[] = [];
  for (const row of rows) {
    const key = `${catalogId}:${row.pageNumber}:${row.rowNumber}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
  }
  return unique;
}
