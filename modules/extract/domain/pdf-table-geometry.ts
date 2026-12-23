import { isRepeatedHeaderRow, type ColumnBinding } from './header-detector';
import { isFooterOrContactLine, normalizeFooterSignature } from './pdf-footer-filter';
import {
  findHeaderInBands,
  refineBoundariesWithData,
  splitBandByGaps,
  tokenSpan,
  type ColumnBoundary,
  type HorizontalBand,
} from './pdf-column-bounds';
import { inferDataDrivenBoundaries, splitWideItemNameBoundaries } from './pdf-subcolumn-splitter';
import { joinCellTokensRtl, joinWrappedCellLines, type PositionedToken } from './rtl-bidi';
import { normalizeDigitsAndSpaces } from './text-quality';

export type { ColumnBoundary };

export interface GeometricPageResult {
  lines: string[];
  rows: string[][];
  rawRowTexts: string[];
  mergedCounts: number[];
  sourceRowNumbersList: number[][];
  sectionContexts?: (string | undefined)[] | undefined;
}

interface PendingRow {
  anchorY: number;
  cells: string[][];
  rawChunks: string[];
  mergedCount: number;
  sourceBands: number[];
  isAnchor: boolean;
  sectionContext?: string | undefined;
}

const BAND_Y_TOLERANCE = 4.5;
const ORPHAN_GLYPH_TOLERANCE = 5.5;
const MAX_STITCH_DISTANCE = 26;
const FOOTER_PAGE_RE = /^\d+\s*[/\\]\s*\d+$/;
const SECTION_KEYWORD_RE = /(?:^|\s)(?:MOTORS|الجملة|بضاعة|قسم|تشكيلة|عروض|HIQ|MOBIS|HAN-AUTO)(?:\s|$|[/\\+-])/i;
const PART_NOUN_RE = /(?:فلتر|باطني|باطنى|بومبة|اسكاتل|اسكاتوال|رمان|سير|جانبية|ضمان|سنة|مساعد|مبرد|بوجي|طرمبة|طوبو|كازكيت|براتشو|ديسك|فرامل|فرينو|سبورطو|بوبينة)/;
const MAKE_DIVIDER_RE = /(?:هيونداي|هونداي|كيا|دايو|سامسونغ|سامسونج|تويوتا|نيسان|شفروليه|شيفروليه|ميتسوبيشي|مازدا|hyundai|kia|daewoo|samsung|nissan|toyota|chevrolet|hiq|mobis)/i;

function isOrphanGlyphBand(band: HorizontalBand): boolean {
  return band.tokens.length > 0 && band.tokens.every((t) => t.str.length <= 2 && t.width <= 3);
}

function mergeOrphanGlyphBands(bands: HorizontalBand[]): HorizontalBand[] {
  const merged = bands.map((b) => ({ ...b, tokens: [...b.tokens] }));
  const dropIndices = new Set<number>();
  for (let i = 0; i < merged.length; i += 1) {
    const cur = merged[i];
    if (!cur || !isOrphanGlyphBand(cur)) continue;
    const prev = i > 0 && !dropIndices.has(i - 1) ? merged[i - 1] : undefined;
    const next = i + 1 < merged.length ? merged[i + 1] : undefined;
    const prevDist = prev ? Math.abs(prev.y - cur.y) : Infinity;
    const nextDist = next ? Math.abs(next.y - cur.y) : Infinity;
    const target = prevDist <= nextDist ? prev : next;
    if (target && Math.min(prevDist, nextDist) <= ORPHAN_GLYPH_TOLERANCE) {
      target.tokens.push(...cur.tokens);
      dropIndices.add(i);
    }
  }
  return merged.filter((_, idx) => !dropIndices.has(idx));
}

export function groupTokensIntoBands(tokens: PositionedToken[]): HorizontalBand[] {
  const sorted = [...tokens].sort((a, b) => b.y - a.y || a.x - b.x);
  const bands: HorizontalBand[] = [];
  for (const token of sorted) {
    const clean = normalizeDigitsAndSpaces(token.str);
    if (!clean) continue;
    const item: PositionedToken = { ...token, str: clean };
    const last = bands[bands.length - 1];
    if (last && Math.abs(last.y - item.y) <= BAND_Y_TOLERANCE) last.tokens.push(item);
    else bands.push({ y: item.y, tokens: [item], bandIndex: bands.length + 1 });
  }
  return mergeOrphanGlyphBands(bands);
}

function assignTokensToColumns(tokens: PositionedToken[], boundaries: ColumnBoundary[]): PositionedToken[][] {
  const buckets: PositionedToken[][] = boundaries.map(() => []);
  for (const token of tokens) {
    const center = tokenSpan(token).center;
    const colIdx = boundaries.findIndex((b) => center >= b.minX && center < b.maxX);
    buckets[colIdx >= 0 ? colIdx : boundaries.length - 1]?.push(token);
  }
  return buckets;
}

function isAnchorBand(cells: string[], boundaries: ColumnBoundary[]): boolean {
  for (let i = 0; i < boundaries.length; i += 1) {
    const b = boundaries[i];
    const cell = cells[i] ?? '';
    if (b && /\d/.test(cell) && (b.bucket === 'itemNumber' || b.bucket === 'price')) return true;
  }
  return false;
}

function isNoiseBand(rawText: string, cells: string[], repeatedFooters?: Set<string>): boolean {
  const compact = normalizeDigitsAndSpaces(rawText);
  if (!compact || FOOTER_PAGE_RE.test(compact)) return true;
  if (isFooterOrContactLine(compact, cells)) return true;
  if (repeatedFooters && repeatedFooters.size > 0 && repeatedFooters.has(normalizeFooterSignature(compact))) return true;
  if (/[\u0900-\u097f\u0250-\u02af]/.test(compact) && !/\d/.test(compact)) return true;
  if (/^(?:صفحة|رقم\s*الصفحة)(?:\s|$|\d)/.test(compact) && cells.filter(Boolean).length <= 2) return true;
  if (/(?:تاريخ\s*الطباع[ةه]|ت\.\s*الطباع[ةه]|رقم\s*الصفح[ةه])/.test(compact) && cells.filter(Boolean).length <= 3) return true;
  return /^(?:قائم[ةه]\s*ال[أا]سعار|قوائم\s*[أا]سعار|كشف\s*[أا]سعار)(?:\s|$|[:：-])/.test(compact);
}

function isSectionDividerBand(band: HorizontalBand, rawLine: string, isAnchor: boolean): boolean {
  if (isAnchor || !rawLine || PART_NOUN_RE.test(rawLine)) return false;
  if (SECTION_KEYWORD_RE.test(rawLine)) return true;
  const left = Math.min(...band.tokens.map((t) => tokenSpan(t).left));
  const right = Math.max(...band.tokens.map((t) => tokenSpan(t).right));
  const isCentered = left >= 150 && right <= 440;
  return isCentered && MAKE_DIVIDER_RE.test(rawLine) && rawLine.split(/\s+/).length <= 7;
}

function toColumnBindings(boundaries: ColumnBoundary[]): ColumnBinding[] {
  return boundaries.map((b, index) => ({ index, bucket: b.bucket, headerLabel: b.headerLabel }));
}

function extractInitialSectionContext(preHeaderBands: HorizontalBand[]): string | undefined {
  let ctx: string | undefined;
  for (const band of preHeaderBands) {
    const raw = joinCellTokensRtl(band.tokens);
    if (!raw || PART_NOUN_RE.test(raw) || isNoiseBand(raw, [raw])) continue;
    if (MAKE_DIVIDER_RE.test(raw) && !/(?:هاتف|نقال|العنوان|شارع|طرابلس|لاستيراد|لأستيراد)/.test(raw)) {
      ctx = raw;
    }
  }
  return ctx;
}

function buildPendingEntries(
  bands: HorizontalBand[],
  boundaries: ColumnBoundary[],
  initialContext: string | undefined,
  repeatedFooters?: Set<string>,
): PendingRow[] {
  const entries: PendingRow[] = [];
  const bindings = toColumnBindings(boundaries);
  let activeSection = initialContext;
  for (const band of bands) {
    const rawLine = joinCellTokensRtl(band.tokens);
    const colTokens = assignTokensToColumns(band.tokens, boundaries);
    const cells = colTokens.map((ct) => joinCellTokensRtl(ct));
    if (isNoiseBand(rawLine, cells, repeatedFooters) || isRepeatedHeaderRow(cells, bindings)) continue;
    const isAnchor = isAnchorBand(cells, boundaries);
    if (isSectionDividerBand(band, rawLine, isAnchor)) {
      if (MAKE_DIVIDER_RE.test(rawLine) || !/^(?:الجملة|بضاعة)/.test(rawLine)) activeSection = rawLine;
      continue;
    }
    entries.push({
      anchorY: band.y,
      cells: cells.map((text) => (text ? [text] : [])),
      rawChunks: [rawLine],
      mergedCount: 1,
      sourceBands: [band.bandIndex],
      isAnchor,
      sectionContext: activeSection,
    });
  }
  return entries;
}

function mergeFragmentIntoAnchor(anchor: PendingRow, fragment: PendingRow): void {
  const isAbove = fragment.anchorY > anchor.anchorY;
  for (let c = 0; c < anchor.cells.length; c += 1) {
    const fragLines = fragment.cells[c];
    const targetLines = anchor.cells[c];
    if (!fragLines?.length || !targetLines) continue;
    if (isAbove) targetLines.unshift(...fragLines);
    else targetLines.push(...fragLines);
  }
  if (isAbove) anchor.rawChunks.unshift(...fragment.rawChunks);
  else anchor.rawChunks.push(...fragment.rawChunks);
  anchor.mergedCount += fragment.mergedCount;
  anchor.sourceBands.push(...fragment.sourceBands);
}

function findNearestAnchorIndex(entries: PendingRow[], fragIdx: number, anchorIndices: number[]): number {
  const fragment = entries[fragIdx];
  if (!fragment || anchorIndices.length === 0) return -1;
  let bestIdx = -1;
  let bestDist = Infinity;
  for (const aIdx of anchorIndices) {
    const anchor = entries[aIdx];
    if (!anchor) continue;
    const dist = Math.abs(fragment.anchorY - anchor.anchorY);
    if (dist < bestDist) { bestDist = dist; bestIdx = aIdx; }
  }
  return bestDist <= MAX_STITCH_DISTANCE ? bestIdx : -1;
}

function stitchContinuationBands(entries: PendingRow[]): PendingRow[] {
  const anchorIndices = entries.flatMap((e, i) => (e.isAnchor ? [i] : []));
  if (anchorIndices.length === 0) return entries;
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry || entry.isAnchor) continue;
    const target = entries[findNearestAnchorIndex(entries, i, anchorIndices)];
    if (target) mergeFragmentIntoAnchor(target, entry);
  }
  return anchorIndices.map((idx) => entries[idx]).filter((e): e is PendingRow => Boolean(e));
}

function finalizeRows(headerLines: string[], headerCells: string[], stitched: PendingRow[]): GeometricPageResult {
  const lines = [...headerLines];
  const rows: string[][] = [headerCells];
  const rawRowTexts: string[] = [headerCells.join(' | ')];
  const mergedCounts: number[] = [1];
  const sourceRowNumbersList: number[][] = [[1]];
  const sectionContexts: (string | undefined)[] = [undefined];
  for (const entry of stitched) {
    const rawText = normalizeDigitsAndSpaces(entry.rawChunks.join(' '));
    lines.push(rawText);
    rows.push(entry.cells.map((parts) => joinWrappedCellLines(parts)));
    rawRowTexts.push(rawText);
    mergedCounts.push(entry.mergedCount);
    sourceRowNumbersList.push([...entry.sourceBands].sort((a, b) => a - b));
    sectionContexts.push(entry.sectionContext);
  }
  return { lines, rows, rawRowTexts, mergedCounts, sourceRowNumbersList, sectionContexts };
}

function pickPageBoundaries(
  headerMatch: ReturnType<typeof findHeaderInBands>,
  fallbackBoundaries: ColumnBoundary[] | null,
  inferred: ReturnType<typeof inferDataDrivenBoundaries>,
): { rawBoundaries: ColumnBoundary[] | null; keptFallback: boolean } {
  if (
    fallbackBoundaries &&
    headerMatch &&
    fallbackBoundaries.length > headerMatch.boundaries.length &&
    fallbackBoundaries.some((b) => b.bucket === 'price') &&
    !headerMatch.boundaries.some((b) => b.bucket === 'price')
  ) {
    return { rawBoundaries: fallbackBoundaries, keptFallback: true };
  }
  return { rawBoundaries: headerMatch?.boundaries ?? fallbackBoundaries ?? inferred?.boundaries ?? null, keptFallback: false };
}

export function extractGeometricTablePage(
  tokens: PositionedToken[],
  fallbackBoundaries: ColumnBoundary[] | null,
  repeatedFooters?: Set<string>,
): { page: GeometricPageResult; boundaries: ColumnBoundary[] | null } {
  const bands = groupTokensIntoBands(tokens);
  const headerMatch = findHeaderInBands(bands);
  const inferred = !headerMatch && !fallbackBoundaries ? inferDataDrivenBoundaries(bands) : null;
  const { rawBoundaries, keptFallback } = pickPageBoundaries(headerMatch, fallbackBoundaries, inferred);
  if (!rawBoundaries) {
    const filtered = bands.filter((b) => !isNoiseBand(joinCellTokensRtl(b.tokens), [joinCellTokensRtl(b.tokens)], repeatedFooters));
    const lines = filtered.map((b) => joinCellTokensRtl(b.tokens)).filter(Boolean);
    const rows = filtered.map((b) => splitBandByGaps(b.tokens).map((g) => joinCellTokensRtl(g)));
    return {
      page: { lines, rows, rawRowTexts: lines, mergedCounts: lines.map(() => 1), sourceRowNumbersList: filtered.map((b) => [b.bandIndex]) },
      boundaries: null,
    };
  }
  const headerIdx = headerMatch ? headerMatch.bandIdx : (inferred ? inferred.headerBandIdx : -1);
  const preHeaderBands = bands.slice(0, Math.max(0, headerIdx + 1));
  const headerLines = preHeaderBands.map((b) => joinCellTokensRtl(b.tokens));
  const dataBands = bands.slice(headerIdx + 1);
  const boundaries = splitWideItemNameBoundaries(refineBoundariesWithData(rawBoundaries, dataBands), dataBands);
  const initialContext = extractInitialSectionContext(preHeaderBands);
  const stitched = stitchContinuationBands(buildPendingEntries(dataBands, boundaries, initialContext, repeatedFooters));
  const useLabels = keptFallback || boundaries.length !== rawBoundaries.length;
  const headerCells = useLabels
    ? boundaries.map((b) => b.headerLabel)
    : (headerMatch?.headerCells ?? inferred?.headerCells ?? boundaries.map((b) => b.headerLabel));
  return { page: finalizeRows(headerLines, headerCells, stitched), boundaries };
}
