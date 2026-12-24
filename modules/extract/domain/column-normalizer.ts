import {
  detectHeaderInRows,
  inferBlankMiddleColumns,
  isRepeatedHeaderRow,
  type ColumnBinding,
} from './header-detector';
import { extractOemFromText, isValidExplicitOem } from './oem-extractor';
import { normalizeDigitsAndSpaces } from './text-quality';
import type { NormalizedColumnRow, RawExtractedPage, RawPriceCandidate } from './types';

const SUMMARY_PREFIX_RE = /^(?:الإجمالي|الاجمالي|المجموع|صفحة|total|page)(?:\s|$|[:：-])/i;

function stripCellQuotes(raw: string): string {
  return normalizeDigitsAndSpaces(raw).replace(/^['"«»]+|['"«»]+$/g, '').trim();
}

function isSummaryOrBlankRow(row: string[]): boolean {
  const nonEmpty = row.map(normalizeDigitsAndSpaces).filter((c) => c.length > 0);
  if (nonEmpty.length === 0) return true;
  const first = nonEmpty[0] ?? '';
  if (!SUMMARY_PREFIX_RE.test(first)) return false;
  if (nonEmpty.length >= 3 && nonEmpty.slice(1).some((c) => /[0-9]/.test(c))) return false;
  return true;
}

function splitCompoundTypeAndCountry(value: string): string {
  const cleaned = stripCellQuotes(value);
  return cleaned.replace(/\s*\/\s*/g, ' - ');
}

function splitCondensedDescription(rawDesc: string, row: { itemName: string; originalNumber: string; type: string }): void {
  const parts = rawDesc.split(/\s*[|\\–—]\s*|\s+\/\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    row.itemName = parts[0] ?? rawDesc;
    for (const extra of parts.slice(1)) {
      if (!row.originalNumber && isValidExplicitOem(extra)) row.originalNumber = extra;
      else if (!row.type) row.type = extra;
    }
    if (row.originalNumber) return;
  }
  const oemRes = extractOemFromText(row.itemName || rawDesc);
  if (!row.originalNumber && oemRes.originalNumber) {
    row.originalNumber = oemRes.originalNumber;
    row.itemName = oemRes.remainingText || rawDesc;
  } else if (!row.itemName) {
    row.itemName = rawDesc;
  }
}

function mapRowWithBindings(
  rawRow: string[],
  bindings: ColumnBinding[],
  pageNumber: number,
  rowNumber: number,
  meta: { rawText?: string; mergedLineCount?: number; sourceRowNumbers?: number[]; sectionContext?: string | undefined },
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
    sectionContext: meta.sectionContext,
    rawText: meta.rawText,
    mergedLineCount: meta.mergedLineCount,
    sourceRowNumbers: meta.sourceRowNumbers,
  };
  for (const b of bindings) {
    const val = normalizeDigitsAndSpaces(rawRow[b.index] ?? '');
    if (!val || b.bucket === 'ignore') continue;
    if (b.bucket === 'itemNumber') acc.itemNumber = acc.itemNumber || stripCellQuotes(val);
    else if (b.bucket === 'itemName') acc.itemName = acc.itemName ? `${acc.itemName} ${val}` : val;
    else if (b.bucket === 'carModel') acc.carModel = acc.carModel || stripCellQuotes(val);
    else if (b.bucket === 'originalNumber') acc.originalNumber = acc.originalNumber || stripCellQuotes(val);
    else if (b.bucket === 'type') acc.type = acc.type ? `${acc.type} ${stripCellQuotes(val)}` : stripCellQuotes(val);
    else if (b.bucket === 'compoundTypeCountry') acc.type = acc.type || splitCompoundTypeAndCountry(val);
    else if (b.bucket === 'price') {
      const candidate: RawPriceCandidate = { label: b.headerLabel || null, rawValue: val };
      acc.priceCandidates.push(candidate);
    }
  }
  if (acc.itemName && ((!acc.originalNumber && bindings.length >= 5) || ((!acc.originalNumber || !acc.type) && bindings.length <= 4))) {
    splitCondensedDescription(acc.itemName, acc);
  }
  return acc;
}

function meetsMinimumRowRule(row: NormalizedColumnRow): boolean {
  if (row.itemName.length > 0) return true;
  return row.itemNumber.length > 0 && row.originalNumber.length > 0;
}

const DIVIDER_PRICE_RE = /^\d+(?:\.\d+)?$/;
const DIVIDER_DIGITS_ONLY_RE = /^\d+$/;

function detectSectionDivider(rawRow: string[], bindings: ColumnBinding[]): string | null {
  for (const b of bindings) {
    if (b.bucket !== 'price') continue;
    const rawPrice = (rawRow[b.index] ?? '').replace(/[,\s]/g, '');
    if (rawPrice && DIVIDER_PRICE_RE.test(rawPrice)) return null;
  }
  const nonEmpty = rawRow.map((c) => c.trim()).filter((c) => c.length > 0);
  if (nonEmpty.length !== 1) return null;
  const only = nonEmpty[0] ?? '';
  if (only.length < 2 || DIVIDER_DIGITS_ONLY_RE.test(only) || SUMMARY_PREFIX_RE.test(only)) {
    return null;
  }
  return only;
}

export function normalizeColumns(pages: RawExtractedPage[]): NormalizedColumnRow[] {
  const result: NormalizedColumnRow[] = [];
  let activeBindings: ColumnBinding[] | null = null;
  let activeSectionContext: string | undefined;

  for (const page of pages) {
    const header = detectHeaderInRows(page.rows);
    if (header) {
      const sampleRows = page.rows.slice(header.rowIndex + 1, header.rowIndex + 25);
      activeBindings = inferBlankMiddleColumns(header.bindings, sampleRows);
    }
    const bindings = activeBindings;
    if (!bindings) continue;
    const startIdx = header ? header.rowIndex + 1 : 0;

    for (let i = startIdx; i < page.rows.length; i += 1) {
      const rawRow = page.rows[i];
      if (!rawRow || isSummaryOrBlankRow(rawRow) || isRepeatedHeaderRow(rawRow, bindings)) {
        continue;
      }
      const divider = detectSectionDivider(rawRow, bindings);
      if (divider) {
        activeSectionContext = divider;
        continue;
      }
      const mapped = mapRowWithBindings(rawRow, bindings, page.pageNumber, i + 1, {
        rawText: page.rawRowTexts?.[i] ?? rawRow.join(' | '),
        mergedLineCount: page.mergedCounts?.[i] ?? 1,
        sourceRowNumbers: page.sourceRowNumbersList?.[i] ?? [i + 1],
        sectionContext: page.sectionContexts?.[i] ?? activeSectionContext,
      });
      if (meetsMinimumRowRule(mapped)) {
        result.push(mapped);
      }
    }
  }
  return result;
}
