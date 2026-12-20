import { detectHeaderInRows, type ColumnBinding } from './header-detector';
import { joinCellTokensRtl, type PositionedToken } from './rtl-bidi';
import { normalizeDigitsAndSpaces } from './text-quality';

export interface ColumnBoundary {
  minX: number;
  maxX: number;
  bucket: ColumnBinding['bucket'];
  headerLabel: string;
  headerIndex: number;
}

export interface HorizontalBand {
  y: number;
  tokens: PositionedToken[];
  bandIndex: number;
}

export interface BandHeaderMatch {
  bandIdx: number;
  boundaries: ColumnBoundary[];
  headerCells: string[];
}

export function tokenSpan(token: PositionedToken): { left: number; right: number; center: number } {
  const width = Math.max(token.width, token.str.length * 3.5);
  return { left: token.x, right: token.x + width, center: token.x + width / 2 };
}

export function splitBandByGaps(tokens: PositionedToken[]): PositionedToken[][] {
  const ltr = [...tokens].sort((a, b) => a.x - b.x);
  const groups: PositionedToken[][] = [];
  let current: PositionedToken[] = [];
  let prevEnd = -Infinity;
  for (const token of ltr) {
    if (prevEnd !== -Infinity && token.x - prevEnd > 11.5 && current.length > 0) {
      groups.push(current);
      current = [token];
    } else {
      current.push(token);
    }
    prevEnd = Math.max(prevEnd, token.x + Math.max(token.width, token.str.length * 4));
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

function buildBoundariesFromGroups(
  groups: PositionedToken[][],
  bindings: ColumnBinding[],
): ColumnBoundary[] {
  const spans = groups.map((g) => {
    const left = Math.min(...g.map((t) => tokenSpan(t).left));
    const right = Math.max(...g.map((t) => tokenSpan(t).right));
    return { left, right };
  });
  return bindings.map((binding, idx) => {
    const cur = spans[idx] ?? { left: 0, right: 0 };
    const prev = idx > 0 ? spans[idx - 1] : undefined;
    const next = idx < spans.length - 1 ? spans[idx + 1] : undefined;
    let minX = prev ? (prev.right + cur.left) / 2 : -Infinity;
    let maxX = next ? (cur.right + next.left) / 2 : Infinity;
    if (binding.bucket === 'itemName' && prev) minX = prev.right + 12;
    if (binding.bucket === 'itemName' && next) maxX = next.left - 4;
    if (prev && bindings[idx - 1]?.bucket === 'itemName') minX = cur.left - 4;
    if (next && bindings[idx + 1]?.bucket === 'itemName') maxX = cur.right + 12;
    return { minX, maxX, bucket: binding.bucket, headerLabel: binding.headerLabel, headerIndex: idx };
  });
}

function joinGroupTopToBottom(group: PositionedToken[]): string {
  const byY = [...group].sort((a, b) => b.y - a.y || a.x - b.x);
  const subLines: PositionedToken[][] = [];
  for (const tok of byY) {
    const last = subLines[subLines.length - 1];
    if (last?.[0] && Math.abs(last[0].y - tok.y) <= 4.5) last.push(tok);
    else subLines.push([tok]);
  }
  return normalizeDigitsAndSpaces(subLines.map((line) => joinCellTokensRtl(line)).filter(Boolean).join(' '));
}

function trySingleBandHeader(band: HorizontalBand, bandIdx: number): BandHeaderMatch | null {
  const groups = splitBandByGaps(band.tokens);
  if (groups.length < 2) return null;
  const headerCells = groups.map((g) => joinCellTokensRtl(g));
  const match = detectHeaderInRows([headerCells]);
  if (!match) return null;
  return { bandIdx, boundaries: buildBoundariesFromGroups(groups, match.bindings), headerCells };
}

function tryMergedHeaderWindow(bands: HorizontalBand[], startIdx: number): (BandHeaderMatch & { matchedCount: number }) | null {
  const startBand = bands[startIdx];
  if (!startBand) return null;
  const windowTokens: PositionedToken[] = [...startBand.tokens];
  let endIdx = startIdx;
  for (let j = startIdx + 1; j < Math.min(bands.length, startIdx + 4); j += 1) {
    const next = bands[j];
    if (!next || startBand.y - next.y > 16) break;
    if (next.tokens.some((t) => /^\d+\.\d{2,3}$/.test(normalizeDigitsAndSpaces(t.str)))) break;
    windowTokens.push(...next.tokens);
    endIdx = j;
  }
  if (endIdx === startIdx) return null;
  const groups = splitBandByGaps(windowTokens);
  if (groups.length < 3) return null;
  const headerCells = groups.map(joinGroupTopToBottom);
  const match = detectHeaderInRows([headerCells]);
  if (!match) return null;
  const matchedCount = match.bindings.filter((b) => b.bucket !== 'ignore').length;
  if (matchedCount < 3) return null;
  return {
    bandIdx: endIdx,
    boundaries: buildBoundariesFromGroups(groups, match.bindings),
    headerCells,
    matchedCount,
  };
}

export function findHeaderInBands(bands: HorizontalBand[]): BandHeaderMatch | null {
  const limit = Math.min(bands.length, 16);
  for (let i = 0; i < limit; i += 1) {
    const band = bands[i];
    if (!band) continue;
    const merged = tryMergedHeaderWindow(bands, i);
    const single = trySingleBandHeader(band, i);
    if (merged && (!single || merged.matchedCount > single.boundaries.filter((b) => b.bucket !== 'ignore').length)) {
      return { bandIdx: merged.bandIdx, boundaries: merged.boundaries, headerCells: merged.headerCells };
    }
    if (single) return single;
  }
  return null;
}

function isCompactColumnToken(bucket: ColumnBinding['bucket'], text: string): boolean {
  const clean = normalizeDigitsAndSpaces(text);
  if (bucket === 'itemNumber') return /^\d{1,8}$|^[A-Z0-9-]{2,12}$/i.test(clean) && !/[\u0600-\u06ff]/.test(clean);
  if (bucket === 'price') return /^\d[\d.,]*$/.test(clean);
  return true;
}

function collectCompactBounds(
  boundaries: ColumnBoundary[],
  dataBands: HorizontalBand[],
): Array<{ lefts: number[]; rights: number[] }> {
  const edges = boundaries.map(() => ({ lefts: [] as number[], rights: [] as number[] }));
  for (const band of dataBands.slice(0, 60)) {
    if (!band.tokens.some((t) => /^\d{1,6}(?:[.,]\d+)?$/.test(t.str))) continue;
    for (const token of band.tokens) {
      const span = tokenSpan(token);
      const colIdx = boundaries.findIndex((b) => span.center >= b.minX && span.center < b.maxX);
      const boundary = colIdx >= 0 ? boundaries[colIdx] : undefined;
      if (!boundary || boundary.bucket === 'itemName' || !isCompactColumnToken(boundary.bucket, token.str)) continue;
      edges[colIdx]?.lefts.push(span.left);
      edges[colIdx]?.rights.push(span.right);
    }
  }
  return edges;
}

function percentile(values: number[], ratio: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * ratio)))] ?? 0;
}

export function refineBoundariesWithData(
  boundaries: ColumnBoundary[],
  dataBands: HorizontalBand[],
): ColumnBoundary[] {
  if (boundaries.length < 3 || dataBands.length === 0) return boundaries;
  const edges = collectCompactBounds(boundaries, dataBands);
  const envelopes = boundaries.map((b, i) => {
    const e = edges[i];
    return b.bucket === 'itemName' || !e || e.lefts.length < 3
      ? null
      : { left: percentile(e.lefts, 0.05), right: percentile(e.rights, 0.95) };
  });
  return boundaries.map((b, i) => {
    const cur = envelopes[i];
    const prev = i > 0 ? envelopes[i - 1] : null;
    const next = i < boundaries.length - 1 ? envelopes[i + 1] : null;
    if (b.bucket === 'itemName') {
      return { ...b, minX: prev ? prev.right + 8 : b.minX, maxX: next ? next.left - 6 : b.maxX };
    }
    const minX = prev && cur ? (prev.right + cur.left) / 2 : (i > 0 && boundaries[i - 1]?.bucket === 'itemName' && cur ? cur.left - 6 : b.minX);
    const maxX = next && cur ? (cur.right + next.left) / 2 : (i < boundaries.length - 1 && boundaries[i + 1]?.bucket === 'itemName' && cur ? cur.right + 8 : b.maxX);
    return { ...b, minX, maxX };
  });
}
