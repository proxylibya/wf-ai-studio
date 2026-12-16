import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';
import { EXTRACTION_LIMITS } from '../../../shared/constants';
import { normalizeDigitsAndSpaces } from '../domain/text-quality';
import type { ExtractedCatalogData, LegacyOfficeConverter } from '../domain/types';

type XmlNode = Record<string, unknown>;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  preserveOrder: true,
  trimValues: false,
});

function getTagName(node: XmlNode): string | null {
  for (const key of Object.keys(node)) {
    if (key !== ':@' && key !== '#text') return key;
  }
  return null;
}

function getChildren(node: XmlNode, tag: string): XmlNode[] {
  const val = node[tag];
  return Array.isArray(val) ? (val as XmlNode[]) : [];
}

function getAttr(node: XmlNode, attr: string): string | undefined {
  const attrs = node[':@'];
  if (!attrs || typeof attrs !== 'object') return undefined;
  const val = (attrs as Record<string, unknown>)[`@_${attr}`];
  return typeof val === 'string' || typeof val === 'number' ? String(val) : undefined;
}

function collectText(nodes: XmlNode[]): string {
  const parts: string[] = [];
  for (const node of nodes) {
    if (typeof node['#text'] === 'string') parts.push(node['#text']);
    const tag = getTagName(node);
    if (tag) parts.push(collectText(getChildren(node, tag)));
  }
  return normalizeDigitsAndSpaces(parts.join(''));
}

function readCellProperties(tcNode: XmlNode): { gridSpan: number; vMerge: 'restart' | 'continue' | null } {
  const children = getChildren(tcNode, 'w:tc');
  let gridSpan = 1;
  let vMerge: 'restart' | 'continue' | null = null;
  for (const child of children) {
    if (getTagName(child) !== 'w:tcPr') continue;
    for (const prop of getChildren(child, 'w:tcPr')) {
      const propTag = getTagName(prop);
      if (propTag === 'w:gridSpan') {
        const spanVal = Number(getAttr(prop, 'w:val') ?? '1');
        if (Number.isFinite(spanVal) && spanVal > 1) gridSpan = Math.min(spanVal, 20);
      } else if (propTag === 'w:vMerge') {
        vMerge = getAttr(prop, 'w:val') === 'restart' ? 'restart' : 'continue';
      }
    }
  }
  return { gridSpan, vMerge };
}

function parseWordTable(tblNode: XmlNode): string[][] {
  const rows: string[][] = [];
  const prevRow = new Map<number, string>();
  for (const tr of getChildren(tblNode, 'w:tbl')) {
    if (getTagName(tr) !== 'w:tr') continue;
    const rowCells: string[] = [];
    let colIdx = 0;
    for (const tc of getChildren(tr, 'w:tr')) {
      if (getTagName(tc) !== 'w:tc') continue;
      const { gridSpan, vMerge } = readCellProperties(tc);
      const rawText = collectText(getChildren(tc, 'w:tc'));
      const text = vMerge === 'continue' ? (prevRow.get(colIdx) ?? rawText) : rawText;
      for (let s = 0; s < gridSpan; s += 1) {
        rowCells.push(text);
        prevRow.set(colIdx + s, text);
      }
      colIdx += gridSpan;
    }
    if (rowCells.some((c) => c.length > 0)) rows.push(rowCells);
  }
  return rows;
}

export async function parseWordCatalog(
  filename: string,
  bytes: Uint8Array,
  legacyConverter?: LegacyOfficeConverter,
): Promise<ExtractedCatalogData> {
  const ext = path.extname(filename).toLowerCase();
  let docxBytes = bytes;
  if (ext === '.doc') {
    if (!legacyConverter) {
      throw new Error('تعذر تحويل ملف .doc القديم بدون محول المكتب المحلي');
    }
    docxBytes = await legacyConverter({ extension: '.doc', bytes });
  }
  const zip = await JSZip.loadAsync(docxBytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('ملف Word غير صالح: تعذر قراءة محتوى المستند');
  }
  const xml = await docFile.async('string');
  const parsed = xmlParser.parse(xml) as XmlNode[];
  const docNode = parsed.find((n) => getTagName(n) === 'w:document');
  const bodyNode = docNode ? getChildren(docNode, 'w:document').find((n) => getTagName(n) === 'w:body') : undefined;
  const lines: string[] = [];
  const rows: string[][] = [];
  for (const item of bodyNode ? getChildren(bodyNode, 'w:body') : []) {
    const tag = getTagName(item);
    if (tag === 'w:p') {
      const text = collectText(getChildren(item, 'w:p'));
      if (text) lines.push(text);
    } else if (tag === 'w:tbl') {
      for (const r of parseWordTable(item)) {
        if (rows.length >= EXTRACTION_LIMITS.MAX_ROWS) {
          throw new Error(`تجاوز الملف الحد الأقصى المسموح للصفوف (${EXTRACTION_LIMITS.MAX_ROWS})`);
        }
        rows.push(r);
      }
    }
  }
  return { pages: [{ pageNumber: 1, lines, rows, usedOcr: false }] };
}
