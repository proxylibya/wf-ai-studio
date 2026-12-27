import type { ExtractionFlagCode, LabRowDto } from '../../../shared/contracts/index';
import { extractBaseCarModel, normalizeYearRangeText } from '../../../shared/libyan-car-catalog';
import { parsePositiveLibyanPrice } from '../../../shared/price-parser';
import { buildCleanItemName } from './item-name-cleaner';
import { extractLibyanCarAndNotes } from './libyan-car-catalog';
import { extractOemFromText, isDimensionSpec, isValidExplicitOem } from './oem-extractor';
import { normalizeDigitsAndSpaces } from './text-quality';
import type { NormalizedColumnRow, RawPriceCandidate } from './types';

const ORIGIN_RE = /(?:كور[يى]ا?|كوري\s*(?:الأزرق|الازرق|الحمراء|اخضر|أخضر)|اصلي|أصلي|صيني[ة]?|تايوان[ي]?|يابان[ي]?|المان[ي]?|ألمان[ي]?|مقلدة|تجاري|فاليو\s*(?:اخضر|أخضر|ازرق|أزرق))/i;
const INLINE_BRAND_RE = /\b(MOBIS|HAN-AUTO|HAN\s+AUTO|HANJIN|HI-Q|HI\.Q|GOLD|GMB|CTR|KJC|VALEO|KYB|BOSCH|DENSO|SKF|ZF|PHC|SGG|LSODS|MZ|MJ|LS|AUTO-Q|TODO|GT|JINBO|MIC|ISUMO|SOFTER|AHDM|KANG|KORS|TAW|Z-PRO|ZPRO|KTF|ROYALINK|NOVOFLO|USK|DONG\s*NAM|DONG\s*YANG|DONGEL|DOOWOON|DOOHAP|CARST|HANON|BTX|MIDO|TCIC|HSC|KFM|JRC|NGK|NPR|KPR|BNB|HYC|MGZ|BEBA|YPR|NAB|ATC|OEM|GM|DL|IT|HK|PK|DYF|RHEEJIN)\b/i;

function normalizeTypeOrBrand(rawType: string): string {
  const cleaned = normalizeDigitsAndSpaces(rawType);
  if (!cleaned) return '';
  return cleaned
    .replace(/كورى/g, 'كوري')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractInlineType(text: string): string {
  const originMatch = ORIGIN_RE.exec(text);
  const brandMatch = INLINE_BRAND_RE.exec(text);
  const parts: string[] = [];
  if (brandMatch?.[1]) parts.push(brandMatch[1].toUpperCase());
  if (originMatch?.[0]) parts.push(originMatch[0].replace(/كورى/g, 'كوري'));
  return [...new Set(parts)].join(' ');
}

const EXPLICIT_ZERO_PRICE_RE = /^0+(?:[.,]0+)?(?:\s*(?:د\.?\s*ل|دينار|lyd))?$/i;
const DUMMY_ONE_PRICE_RE = /^1(?:[.,]0+)?(?:\s*(?:د\.?\s*ل|دينار|lyd))?$/i;

interface ParsedPriceBundle {
  primary: string | null;
  secondaryAmount: string | null;
  secondaryLabel: string | null;
  hasForeignCurrency: boolean;
  hasRatioAnomaly: boolean;
  hasExplicitZeroPrice: boolean;
  hasDummyOnePrice: boolean;
}

function parseSinglePrice(rawValue: string): { amount: number | null; foreign: boolean } {
  return parsePositiveLibyanPrice(normalizeDigitsAndSpaces(rawValue));
}

function analyzePrices(candidates: RawPriceCandidate[]): ParsedPriceBundle {
  const parsed: Array<{ amount: number; label: string | null }> = [];
  let hasForeignCurrency = false;
  let hasExplicitZeroPrice = false;
  let hasDummyOnePrice = false;
  for (const c of candidates) {
    const cleaned = normalizeDigitsAndSpaces(c.rawValue);
    if (EXPLICIT_ZERO_PRICE_RE.test(cleaned)) hasExplicitZeroPrice = true;
    else if (DUMMY_ONE_PRICE_RE.test(cleaned)) hasDummyOnePrice = true;
    const res = parseSinglePrice(cleaned);
    if (res.foreign) hasForeignCurrency = true;
    if (res.amount !== null) parsed.push({ amount: res.amount, label: c.label });
  }
  if (parsed.length === 0) {
    return { primary: null, secondaryAmount: null, secondaryLabel: null, hasForeignCurrency, hasRatioAnomaly: false, hasExplicitZeroPrice, hasDummyOnePrice };
  }
  const cashIdx = parsed.findIndex((p) => p.label !== null && /(?:نقدي|cash)/i.test(p.label));
  const primaryIdx = cashIdx >= 0 ? cashIdx : 0;
  const primary = parsed[primaryIdx];
  const secondary = parsed.find((_, idx) => idx !== primaryIdx);
  let hasRatioAnomaly = false;
  if (primary && secondary && primary.amount > 0) {
    const ratio = secondary.amount / primary.amount;
    if (ratio < 0.7 || ratio > 2.5) hasRatioAnomaly = true;
  }
  return {
    primary: primary ? primary.amount.toFixed(3) : null,
    secondaryAmount: secondary ? secondary.amount.toFixed(3) : null,
    secondaryLabel: secondary?.label ? secondary.label.trim() : (secondary ? 'السعر الثاني' : null),
    hasForeignCurrency,
    hasRatioAnomaly,
    hasExplicitZeroPrice,
    hasDummyOnePrice,
  };
}

function computeConfidence(row: {
  itemNumber: string;
  itemName: string;
  carModel: string;
  originalNumber: string;
  type: string;
  pricePrimary: string | null;
  hasRatioAnomaly: boolean;
  hasForeignCurrency: boolean;
}): number {
  let score = 0;
  if (row.itemNumber) score += 0.22;
  if (row.itemName.length >= 4) score += 0.22;
  if (row.originalNumber) score += 0.2;
  if (row.carModel) score += 0.14;
  if (row.type) score += 0.08;
  if (row.pricePrimary) score += 0.14;
  if (row.hasRatioAnomaly) score -= 0.22;
  if (row.hasForeignCurrency) score -= 0.15;
  return Math.max(0.05, Math.min(1, Number(score.toFixed(2))));
}

function collectFlags(input: {
  mergedLineCount: number;
  oemFromName: boolean;
  hasInvalidOemSpec: boolean;
  modelFromName: boolean;
  technicalNotes: string;
  itemNumber: string;
  originalNumber: string;
  carModel: string;
  pricePrimary: string | null;
  hasRatioAnomaly: boolean;
  hasForeignCurrency: boolean;
  hasExplicitZeroPrice: boolean;
  hasDummyOnePrice: boolean;
  confidence: number;
}): ExtractionFlagCode[] {
  const flags: ExtractionFlagCode[] = [];
  if (input.mergedLineCount > 1) flags.push('MERGED_MULTILINE');
  if (input.oemFromName) flags.push('OEM_EXTRACTED_FROM_NAME');
  if (input.hasInvalidOemSpec) flags.push('INVALID_OEM_SPEC');
  if (input.modelFromName) flags.push('MODEL_EXTRACTED_FROM_NAME');
  if (input.technicalNotes) flags.push('TECHNICAL_NOTES_EXTRACTED');
  if (!input.itemNumber) flags.push('MISSING_ITEM_NUMBER');
  if (!input.originalNumber) flags.push('MISSING_OEM');
  if (!input.carModel) flags.push('MISSING_CAR_MODEL');
  if (!input.pricePrimary) flags.push('MISSING_PRICE');
  if (input.hasExplicitZeroPrice) flags.push('ZERO_PRICE_IN_SOURCE');
  if (input.hasDummyOnePrice) flags.push('SUSPICIOUS_ZERO_OR_DUMMY_PRICE');
  if (input.hasRatioAnomaly) flags.push('PRICE_RATIO_ANOMALY');
  if (input.hasForeignCurrency) flags.push('FOREIGN_CURRENCY');
  if (input.confidence < 0.65) flags.push('LOW_CONFIDENCE');
  return flags;
}

function stripOuterQuotes(raw: string): string {
  return normalizeDigitsAndSpaces(raw).replace(/^['"«»]+|['"«»]+$/g, '').trim();
}

function evaluateRowFields(row: NormalizedColumnRow) {
  const rawItemName = normalizeYearRangeText(normalizeDigitsAndSpaces(row.itemName));
  const explicitOem = stripOuterQuotes(row.originalNumber);
  const explicitOemValid = explicitOem.length > 0 && isValidExplicitOem(explicitOem, { allowFourDigit: false });
  const oemIsDimension = explicitOem.length > 0 && isDimensionSpec(explicitOem);
  const hasInvalidOemSpec = explicitOem.length > 0 && !explicitOemValid;
  const oemRes = explicitOemValid
    ? { originalNumber: explicitOem, secondaryCodes: [], remainingText: rawItemName }
    : extractOemFromText(rawItemName);
  const carRes = extractLibyanCarAndNotes(rawItemName);
  const sectionCar = !carRes.baseCarModel && row.sectionContext ? extractLibyanCarAndNotes(row.sectionContext).baseCarModel : '';
  const explicitModel = stripOuterQuotes(row.carModel);
  const carModel = extractBaseCarModel(explicitModel) || carRes.baseCarModel || sectionCar;
  const technicalNotes = [carRes.technicalNotes, oemIsDimension ? explicitOem : ''].filter(Boolean).join(' · ');
  const sectionType = row.sectionContext ? extractInlineType(row.sectionContext) : '';
  const normalizedType = normalizeTypeOrBrand(stripOuterQuotes(row.type)) || extractInlineType(rawItemName) || sectionType;
  const cleanItemName = buildCleanItemName({
    rawItemName,
    originalNumber: oemRes.originalNumber,
    normalizedType,
    brandRe: INLINE_BRAND_RE,
    originRe: ORIGIN_RE,
  });
  const prices = analyzePrices(row.priceCandidates);
  return {
    rawItemName,
    cleanItemName,
    itemNumber: stripOuterQuotes(row.itemNumber),
    oem: oemRes.originalNumber,
    oemFromName: !explicitOemValid && oemRes.originalNumber.length > 0,
    hasInvalidOemSpec,
    carModel,
    modelFromName: !explicitModel && carRes.baseCarModel.length > 0,
    technicalNotes,
    normalizedType,
    prices,
  };
}

function buildRowScore(row: NormalizedColumnRow, f: ReturnType<typeof evaluateRowFields>, mergedLineCount: number) {
  const confidence = computeConfidence({
    itemNumber: f.itemNumber,
    itemName: f.rawItemName,
    carModel: f.carModel,
    originalNumber: f.oem,
    type: f.normalizedType,
    pricePrimary: f.prices.primary,
    hasRatioAnomaly: f.prices.hasRatioAnomaly,
    hasForeignCurrency: f.prices.hasForeignCurrency,
  });
  const flags = collectFlags({
    mergedLineCount,
    oemFromName: f.oemFromName,
    hasInvalidOemSpec: f.hasInvalidOemSpec,
    modelFromName: f.modelFromName,
    technicalNotes: f.technicalNotes,
    itemNumber: f.itemNumber,
    originalNumber: f.oem,
    carModel: f.carModel,
    pricePrimary: f.prices.primary,
    hasRatioAnomaly: f.prices.hasRatioAnomaly,
    hasForeignCurrency: f.prices.hasForeignCurrency,
    hasExplicitZeroPrice: f.prices.hasExplicitZeroPrice,
    hasDummyOnePrice: f.prices.hasDummyOnePrice,
    confidence,
  });
  return { confidence, flags };
}

export function disentangleNormalizedRow(row: NormalizedColumnRow, rowIdx: number): LabRowDto {
  const f = evaluateRowFields(row);
  const mergedLineCount = row.mergedLineCount ?? 1;
  const { confidence, flags } = buildRowScore(row, f, mergedLineCount);
  return {
    id: `p${row.pageNumber}-r${row.rowNumber}-${rowIdx}`,
    pageNumber: row.pageNumber,
    rowNumber: row.rowNumber,
    sourceRowNumbers: row.sourceRowNumbers ?? [row.rowNumber],
    mergedLineCount,
    rawText: row.rawText ?? f.rawItemName,
    itemNumber: f.itemNumber,
    itemName: f.cleanItemName,
    carModel: f.carModel,
    originalNumber: f.oem,
    type: f.normalizedType,
    technicalNotes: f.technicalNotes,
    pricePrimary: f.prices.primary,
    priceSecondaryAmount: f.prices.secondaryAmount,
    priceSecondaryLabel: f.prices.secondaryLabel,
    confidence,
    flags,
  };
}

export interface PersistedPartRow {
  pageNumber: number;
  rowNumber: number;
  itemNumber: string;
  itemName: string;
  carModel: string;
  originalNumber: string;
  type: string;
  technicalNotes: string;
  pricePrimary: string | null;
  priceSecondaryAmount: string | null;
  priceSecondaryLabel: string | null;
  confidence: number;
  flags: ExtractionFlagCode[];
  priceCandidates: NormalizedColumnRow['priceCandidates'];
}

export function disentangleForPersistence(rows: NormalizedColumnRow[]): PersistedPartRow[] {
  return rows.map((row, idx) => {
    const d = disentangleNormalizedRow(row, idx);
    return {
      pageNumber: d.pageNumber,
      rowNumber: d.rowNumber,
      itemNumber: d.itemNumber,
      itemName: d.itemName,
      carModel: d.carModel,
      originalNumber: d.originalNumber,
      type: d.type,
      technicalNotes: d.technicalNotes,
      pricePrimary: d.pricePrimary,
      priceSecondaryAmount: d.priceSecondaryAmount,
      priceSecondaryLabel: d.priceSecondaryLabel,
      confidence: d.confidence,
      flags: d.flags,
      priceCandidates: row.priceCandidates,
    };
  });
}

