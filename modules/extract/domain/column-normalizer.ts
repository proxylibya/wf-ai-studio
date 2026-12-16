import { detectHeaderInRows, isRepeatedHeaderRow, type ColumnBinding } from './header-detector';
import { normalizeDigitsAndSpaces } from './text-quality';
import type { NormalizedColumnRow, RawExtractedPage, RawPriceCandidate } from './types';

const SUMMARY_PREFIX_RE = /^(?:الإجمالي|الاجمالي|المجموع|صفحة|total|page)(?:\s|$|[:：-])/i;
const OE_TOKEN_RE = /\b([A-Z0-9]{2,6}[-]?[A-Z0-9]{3,10})\b/;

function isSummaryOrBlankRow(row: string[]): boolean {
  const nonEmpty = row.map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
  if (nonEmpty.length === 0) return true;
  if (nonEmpty.length === 1 && SUMMARY_PREFIX_RE.test(nonEmpty[0] ?? '')) return true;
  return SUMMARY_PREFIX_RE.test(nonEmpty[0] ?? '');
}

function splitCompoundTypeAndCountry(value: string): string {
  const cleaned = normalizeDigitsAndSpaces(value);
  return cleaned.replace(/\s*\/\s*/g, ' - ');
}

function splitCondensedDescription(rawDesc: string, row: { itemName: string; originalNumber: string; type: string }): void {
  const parts = rawDesc.split(/\s*[|/\\–—]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    row.itemName = parts[0] ?? rawDesc;
    for (const extra of parts.slice(1)) {
      if (!row.originalNumber && /^[A-Z0-9-]{5,}$/i.test(extra)) row.originalNumber = extra;
      else if (!row.type) row.type = extra;
    }
    return;
  }
  const oeMatch = OE_TOKEN_RE.exec(rawDesc);
  if (!row.originalNumber && oeMatch?.[1] && /\d/.test(oeMatch[1]) && oeMatch[1].length >= 6) {
    row.originalNumber = oeMatch[1];
    row.itemName = normalizeDigitsAndSpaces(rawDesc.replace(oeMatch[1], ''));
  } else {
    row.itemName = rawDesc;
  }
}

function mapRowWithBindings(
  rawRow: string[],
  bindings: ColumnBinding[],
  pageNumber: number,
  rowNumber: number,
): NormalizedColumnRow {
  const acc: NormalizedColumnRow = {
    pageNumber,
    rowNumber,
    itemNumber: '',
    itemName: '',
    carModel: '',
    originalNumber: '',
    type: '',
    priceCandidates: [],
  };
  for (const b of bindings) {
    const val = normalizeDigitsAndSpaces(rawRow[b.index] ?? '');
    if (!val || b.bucket === 'ignore') continue;
    if (b.bucket === 'itemNumber') acc.itemNumber = acc.itemNumber || val;
    else if (b.bucket === 'itemName') acc.itemName = acc.itemName ? `${acc.itemName} ${val}` : val;
    else if (b.bucket === 'carModel') acc.carModel = acc.carModel || val;
    else if (b.bucket === 'originalNumber') acc.originalNumber = acc.originalNumber || val;
    else if (b.bucket === 'type') acc.type = acc.type ? `${acc.type} ${val}` : val;
    else if (b.bucket === 'compoundTypeCountry') acc.type = acc.type || splitCompoundTypeAndCountry(val);
    else if (b.bucket === 'price') {
      const candidate: RawPriceCandidate = { label: b.headerLabel || null, rawValue: val };
      acc.priceCandidates.push(candidate);
    }
  }
  if (acc.itemName && (!acc.originalNumber || !acc.type) && bindings.length <= 4) {
    splitCondensedDescription(acc.itemName, acc);
  }
  return acc;
}

function meetsMinimumRowRule(row: NormalizedColumnRow): boolean {
  if (row.itemName.length > 0) return true;
  return row.itemNumber.length > 0 && row.originalNumber.length > 0;
}

export function normalizeColumns(pages: RawExtractedPage[]): NormalizedColumnRow[] {
  const result: NormalizedColumnRow[] = [];
  let activeBindings: ColumnBinding[] | null = null;

  for (const page of pages) {
    const header = detectHeaderInRows(page.rows);
    if (header) activeBindings = header.bindings;
    const bindings = activeBindings;
    if (!bindings) continue;
    const startIdx = header ? header.rowIndex + 1 : 0;

    for (let i = startIdx; i < page.rows.length; i += 1) {
      const rawRow = page.rows[i];
      if (!rawRow || isSummaryOrBlankRow(rawRow) || isRepeatedHeaderRow(rawRow, bindings)) {
        continue;
      }
      const mapped = mapRowWithBindings(rawRow, bindings, page.pageNumber, i + 1);
      if (meetsMinimumRowRule(mapped)) {
        result.push(mapped);
      }
    }
  }
  return result;
}
