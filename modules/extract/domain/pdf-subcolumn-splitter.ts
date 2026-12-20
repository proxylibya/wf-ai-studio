import type { ColumnBoundary, HorizontalBand } from './pdf-column-bounds';
import type { PositionedToken } from './rtl-bidi';
import { normalizeDigitsAndSpaces } from './text-quality';

interface XCluster {
  left: number;
  right: number;
  tokens: PositionedToken[];
  supportRows: number;
}

const MIN_GUTTER_PT = 14;
const ARABIC_RE = /[\u0600-\u06ff]/;
const PRICE_NUM_RE = /^\d{1,6}(?:[.,]\d{1,3})?$/;
const OEM_TOKEN_RE = /^(?:[A-Z0-9]{2,6}-[A-Z0-9]{2,10}|\d{5,12}|(?=[A-Z0-9]{4,14}$)(?=.*\d)(?=.*[A-Z])[A-Z0-9]+)$/i;

function spanOf(t: PositionedToken): { left: number; right: number; center: number } {
  const w = Math.max(t.width, t.str.length * 3.5);
  return { left: t.x, right: t.x + w, center: t.x + w / 2 };
}

function selectDataSample(bands: HorizontalBand[]): HorizontalBand[] {
  return bands
    .filter((b) => b.tokens.some((t) => PRICE_NUM_RE.test(normalizeDigitsAndSpaces(t.str))))
    .slice(0, 60);
}

function buildOccupancy(
  sample: HorizontalBand[],
  minX: number,
  maxX: number,
): { offset: number; counts: number[]; inRangeTokens: PositionedToken[] } {
  const lo = Math.max(0, Math.floor(minX));
  const hi = Math.min(900, Math.ceil(maxX));
  const len = Math.max(1, hi - lo + 1);
  const counts = new Array<number>(len).fill(0);
  const inRangeTokens: PositionedToken[] = [];
  for (const band of sample) {
    const rowCols = new Set<number>();
    for (const tok of band.tokens) {
      const s = spanOf(tok);
      if (s.center < minX || s.center >= maxX) continue;
      inRangeTokens.push(tok);
      const a = Math.max(lo, Math.floor(s.left));
      const b = Math.min(hi, Math.ceil(s.right));
      for (let x = a; x <= b; x += 1) rowCols.add(x - lo);
    }
    for (const idx of rowCols) counts[idx] = (counts[idx] ?? 0) + 1;
  }
  return { offset: lo, counts, inRangeTokens };
}

function extractRawIntervals(counts: number[], offset: number, threshold: number): Array<{ left: number; right: number }> {
  const raw: Array<{ left: number; right: number }> = [];
  let start = -1;
  for (let i = 0; i < counts.length; i += 1) {
    const active = (counts[i] ?? 0) > threshold;
    if (active && start < 0) start = i + offset;
    else if (!active && start >= 0) {
      raw.push({ left: start, right: i - 1 + offset });
      start = -1;
    }
  }
  if (start >= 0) raw.push({ left: start, right: counts.length - 1 + offset });
  const merged: Array<{ left: number; right: number }> = [];
  for (const iv of raw) {
    const prev = merged[merged.length - 1];
    if (prev && iv.left - prev.right < MIN_GUTTER_PT) prev.right = iv.right;
    else merged.push({ ...iv });
  }
  return merged;
}

function buildClustersInRange(bands: HorizontalBand[], minX: number, maxX: number): XCluster[] {
  const sample = selectDataSample(bands);
  if (sample.length < 3) return [];
  const { offset, counts, inRangeTokens } = buildOccupancy(sample, minX, maxX);
  const threshold = Math.max(1, Math.floor(sample.length * 0.04));
  const intervals = extractRawIntervals(counts, offset, threshold);
  const minSupport = Math.max(3, Math.floor(sample.length * 0.22));
  const clusters: XCluster[] = [];
  for (const iv of intervals) {
    const tokens = inRangeTokens.filter((t) => {
      const c = spanOf(t).center;
      return c >= iv.left - 2 && c <= iv.right + 2;
    });
    const supportRows = sample.filter((b) =>
      b.tokens.some((t) => {
        const c = spanOf(t).center;
        return c >= iv.left - 2 && c <= iv.right + 2;
      }),
    ).length;
    if (supportRows >= minSupport && tokens.length > 0) {
      clusters.push({ left: iv.left, right: iv.right, tokens, supportRows });
    }
  }
  return clusters;
}

function measureClusterStats(cluster: XCluster): { arabicRatio: number; oemRatio: number; priceRatio: number } {
  let arabic = 0;
  let oem = 0;
  let price = 0;
  for (const t of cluster.tokens) {
    const s = normalizeDigitsAndSpaces(t.str);
    if (ARABIC_RE.test(s)) arabic += 1;
    if (OEM_TOKEN_RE.test(s)) oem += 1;
    if (PRICE_NUM_RE.test(s)) price += 1;
  }
  const n = Math.max(1, cluster.tokens.length);
  return { arabicRatio: arabic / n, oemRatio: oem / n, priceRatio: price / n };
}

function createSubBoundaries(
  base: ColumnBoundary,
  clusters: XCluster[],
  buckets: Array<ColumnBoundary['bucket']>,
): ColumnBoundary[] {
  return clusters.map((c, idx) => {
    const prev = idx > 0 ? clusters[idx - 1] : undefined;
    const next = idx < clusters.length - 1 ? clusters[idx + 1] : undefined;
    const minX = prev ? (prev.right + c.left) / 2 : base.minX;
    const maxX = next ? (c.right + next.left) / 2 : base.maxX;
    const bucket = buckets[idx] ?? 'itemName';
    const label = bucket === 'originalNumber' ? 'الرقم الأصلي' : (bucket === 'type' ? 'النوع' : base.headerLabel);
    return { minX, maxX, bucket, headerLabel: label, headerIndex: base.headerIndex };
  });
}

function assignLeftSubBuckets(
  leftClusters: XCluster[],
  hasOriginal: boolean,
  hasType: boolean,
): Array<ColumnBoundary['bucket']> | null {
  if (leftClusters.length === 2 && !hasOriginal && !hasType) {
    return ['originalNumber', 'type', 'itemName'];
  }
  if (leftClusters.length === 1) {
    const c = leftClusters[0];
    if (!c) return null;
    const stats = measureClusterStats(c);
    if (!hasOriginal && stats.oemRatio >= 0.35 && stats.arabicRatio <= 0.45) {
      return ['originalNumber', 'itemName'];
    }
    if (!hasType && stats.arabicRatio <= 0.5 && c.right - c.left <= 95) {
      return ['type', 'itemName'];
    }
  }
  return null;
}

export function splitWideItemNameBoundaries(
  boundaries: ColumnBoundary[],
  dataBands: HorizontalBand[],
): ColumnBoundary[] {
  const hasOriginal = boundaries.some((b) => b.bucket === 'originalNumber');
  const hasType = boundaries.some((b) => b.bucket === 'type' || b.bucket === 'compoundTypeCountry');
  const result: ColumnBoundary[] = [];
  for (const b of boundaries) {
    if (b.bucket !== 'itemName') {
      result.push(b);
      continue;
    }
    const lo = Number.isFinite(b.minX) ? b.minX : 0;
    const hi = Number.isFinite(b.maxX) ? b.maxX : 700;
    const clusters = buildClustersInRange(dataBands, lo, hi);
    if (clusters.length < 2 || clusters.length > 3) {
      result.push(b);
      continue;
    }
    const rightMost = clusters[clusters.length - 1];
    if (!rightMost || measureClusterStats(rightMost).arabicRatio < 0.3) {
      result.push(b);
      continue;
    }
    const assigned = assignLeftSubBuckets(clusters.slice(0, -1), hasOriginal, hasType);
    if (!assigned) {
      result.push(b);
      continue;
    }
    result.push(...createSubBoundaries(b, clusters, assigned));
  }
  return result.map((b, idx) => ({ ...b, headerIndex: idx }));
}

const DATA_DRIVEN_LABELS: Record<ColumnBoundary['bucket'], string> = {
  price: 'السعر',
  itemNumber: 'رقم الصنف',
  itemName: 'اسم الصنف',
  originalNumber: 'الرقم الأصلي',
  type: 'النوع',
  carModel: 'الموديل',
  compoundTypeCountry: 'الشركة / البلد',
  ignore: '',
};

function assignDataDrivenBuckets(clusters: XCluster[]): ColumnBoundary[] | null {
  if (clusters.length < 3 || clusters.length > 7) return null;
  const first = clusters[0];
  const last = clusters[clusters.length - 1];
  if (!first || !last) return null;
  if (measureClusterStats(first).priceRatio < 0.55 || measureClusterStats(last).arabicRatio > 0.25) return null;
  const interior = clusters.slice(1, -1);
  const nameIdx = interior.reduce((best, c, idx) => {
    const curArabic = measureClusterStats(c).arabicRatio * (c.right - c.left);
    const bestC = interior[best];
    const bestArabic = bestC ? measureClusterStats(bestC).arabicRatio * (bestC.right - bestC.left) : -1;
    return curArabic > bestArabic ? idx : best;
  }, 0);
  const nameCluster = interior[nameIdx];
  if (!nameCluster || measureClusterStats(nameCluster).arabicRatio < 0.35) return null;
  const leftOfName = interior.slice(0, nameIdx);
  const buckets: Array<ColumnBoundary['bucket']> = ['price'];
  if (leftOfName.length === 2) buckets.push('originalNumber', 'type');
  else if (leftOfName.length === 1 && leftOfName[0]) {
    buckets.push(measureClusterStats(leftOfName[0]).oemRatio >= 0.35 ? 'originalNumber' : 'type');
  } else if (leftOfName.length > 2) {
    buckets.push('originalNumber', 'type', ...new Array<'ignore'>(leftOfName.length - 2).fill('ignore'));
  }
  buckets.push('itemName', ...new Array<'ignore'>(Math.max(0, interior.length - nameIdx - 1)).fill('ignore'), 'itemNumber');
  return clusters.map((c, idx) => {
    const prev = idx > 0 ? clusters[idx - 1] : undefined;
    const next = idx < clusters.length - 1 ? clusters[idx + 1] : undefined;
    const bucket = buckets[idx] ?? 'ignore';
    return {
      minX: prev ? (prev.right + c.left) / 2 : -Infinity,
      maxX: next ? (c.right + next.left) / 2 : Infinity,
      bucket,
      headerLabel: DATA_DRIVEN_LABELS[bucket],
      headerIndex: idx,
    };
  });
}

export function inferDataDrivenBoundaries(
  bands: HorizontalBand[],
): { headerBandIdx: number; boundaries: ColumnBoundary[]; headerCells: string[] } | null {
  const clusters = buildClustersInRange(bands, 0, 750);
  const boundaries = assignDataDrivenBuckets(clusters);
  if (!boundaries) return null;
  const firstDataIdx = bands.findIndex((b) =>
    b.tokens.some((t) => PRICE_NUM_RE.test(normalizeDigitsAndSpaces(t.str))) && b.tokens.length >= 3,
  );
  const candidateHeaderIdx = firstDataIdx > 0 ? firstDataIdx - 1 : -1;
  const candidateHeader = candidateHeaderIdx >= 0 ? bands[candidateHeaderIdx] : undefined;
  const skipHeaderBand = Boolean(
    candidateHeader &&
      candidateHeader.tokens.length >= 2 &&
      !candidateHeader.tokens.some((t) => /^\d+\.\d{2,3}$/.test(normalizeDigitsAndSpaces(t.str))),
  );
  return {
    headerBandIdx: skipHeaderBand ? candidateHeaderIdx : -1,
    boundaries,
    headerCells: boundaries.map((b) => b.headerLabel),
  };
}
