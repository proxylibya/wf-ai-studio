import type { MetadataSource } from '../../../shared/constants';
import {
  extractDateFromFooters,
  extractFromFilenameFallback,
  extractFromPdfInfo,
  extractLibyanPhonesFromText,
  hasGarbledOrReversedArabic,
  looksLikeTableHeader,
  parseIssueDateFromText,
  validateSupplierCandidate,
} from './metadata-layers';
import { normalizeDigitsAndSpaces } from './text-quality';
import type { ExtractedCatalogData, FirstPageMetadata, RawExtractedPage } from './types';

export type ExtractMetadataOptions = Pick<
  ExtractedCatalogData,
  | 'filename'
  | 'pdfInfo'
  | 'headerSupplierOverride'
  | 'headerIssuedAtOverride'
  | 'headerMetadataConfidence'
  | 'headerFingerprint'
  | 'headerPhones'
  | 'headerGarbled'
  | 'hasHeaderImage'
  | 'matchedSupplierName'
  | 'matchedSupplierSource'
>;

interface ResolvedSupplier {
  name: string | null;
  confidence: number;
  source: MetadataSource | null;
  rejectedTitleCandidate: string | null;
}

interface ResolvedDate {
  issuedAt: Date | null;
  confidence: number;
  source: MetadataSource | null;
}

function collectPreHeaderLines(firstPage: RawExtractedPage): {
  cleanLines: string[];
  rawLinesForDate: string[];
  skippedGarbled: boolean;
} {
  const sourceLines = (firstPage.rawLines && firstPage.rawLines.length > 0 ? firstPage.rawLines : firstPage.lines).slice(0, 14);
  const cleanLines: string[] = [];
  const rawLinesForDate: string[] = [];
  let skippedGarbled = Boolean(firstPage.headerGarbled);
  for (const rawLine of sourceLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    rawLinesForDate.push(trimmed);
    if (hasGarbledOrReversedArabic(trimmed)) {
      skippedGarbled = true;
      continue;
    }
    const line = normalizeDigitsAndSpaces(trimmed);
    if (!line) continue;
    if (looksLikeTableHeader(line)) break;
    cleanLines.push(line);
  }
  return { cleanLines, rawLinesForDate, skippedGarbled };
}

function pickLayer1Supplier(lines: string[]): ResolvedSupplier {
  const candidates = lines.slice(0, 10).map(normalizeDigitsAndSpaces).filter((l) => l.length >= 3);
  const explicitRe = /^(?:المور[دّ]|الشركة\s*الموردة|شركة|مؤسسة|مكتب|معرض|توكيل|محل(?:ات)?|ابوكتيف|مركز|مجموعة|دار)\b/;
  const explicit = candidates.find((l) => explicitRe.test(l));
  if (explicit) {
    const checked = validateSupplierCandidate(explicit);
    if (checked.valid) {
      return { name: checked.valid, confidence: 0.94, source: 'first-page-text', rejectedTitleCandidate: null };
    }
  }
  let rejectedTitleCandidate: string | null = null;
  let firstLatinFallback: string | null = null;
  for (const line of candidates) {
    const checked = validateSupplierCandidate(line);
    if (checked.rejectedTitle) rejectedTitleCandidate = rejectedTitleCandidate ?? checked.rejectedTitle;
    if (checked.valid) {
      if (/[\u0600-\u06ff]{3,}/.test(checked.valid)) {
        return { name: checked.valid, confidence: 0.82, source: 'first-page-text', rejectedTitleCandidate };
      }
      firstLatinFallback = firstLatinFallback ?? checked.valid;
    }
  }
  if (firstLatinFallback) {
    return { name: firstLatinFallback, confidence: 0.7, source: 'first-page-text', rejectedTitleCandidate };
  }
  return { name: null, confidence: 0, source: null, rejectedTitleCandidate };
}

function resolveSupplierLayers(
  topLines: string[],
  options: ExtractMetadataOptions,
  pdfInfoResult: { supplier: string | null; issuedAt: Date | null },
  filenameResult: { supplier: string | null; issuedAt: Date | null },
): ResolvedSupplier {
  if (options.matchedSupplierName && options.matchedSupplierSource) {
    const confidence = options.matchedSupplierSource === 'header-fingerprint' ? 0.97 : 0.92;
    return {
      name: options.matchedSupplierName,
      confidence,
      source: options.matchedSupplierSource,
      rejectedTitleCandidate: null,
    };
  }
  const layer1 = pickLayer1Supplier(topLines);
  if (layer1.name) return layer1;
  if (options.headerSupplierOverride) {
    const checked = validateSupplierCandidate(options.headerSupplierOverride);
    if (checked.valid) {
      const conf = Math.max(0.5, Math.min(0.98, options.headerMetadataConfidence ?? 0.85));
      return { name: checked.valid, confidence: conf, source: 'header-image-ocr', rejectedTitleCandidate: layer1.rejectedTitleCandidate };
    }
  }
  if (pdfInfoResult.supplier) {
    return { name: pdfInfoResult.supplier, confidence: 0.55, source: 'pdf-info', rejectedTitleCandidate: layer1.rejectedTitleCandidate };
  }
  if (filenameResult.supplier) {
    return { name: filenameResult.supplier, confidence: 0.35, source: 'filename-fallback', rejectedTitleCandidate: layer1.rejectedTitleCandidate };
  }
  return layer1;
}

function resolveIssueDateLayers(
  rawLinesForDate: string[],
  pages: RawExtractedPage[],
  options: ExtractMetadataOptions,
  pdfInfoResult: { supplier: string | null; issuedAt: Date | null },
  filenameResult: { supplier: string | null; issuedAt: Date | null },
): ResolvedDate {
  for (const rawLine of rawLinesForDate) {
    const parsed = parseIssueDateFromText(rawLine);
    if (parsed) return { issuedAt: parsed, confidence: 0.95, source: 'first-page-text' };
  }
  if (options.headerIssuedAtOverride) {
    const layer2 = parseIssueDateFromText(options.headerIssuedAtOverride);
    if (layer2) return { issuedAt: layer2, confidence: options.headerMetadataConfidence ?? 0.85, source: 'header-image-ocr' };
  }
  const layer3 = extractDateFromFooters(pages);
  if (layer3) return { issuedAt: layer3, confidence: 0.85, source: 'footer-scan' };
  if (pdfInfoResult.issuedAt) return { issuedAt: pdfInfoResult.issuedAt, confidence: 0.65, source: 'pdf-info' };
  if (filenameResult.issuedAt) return { issuedAt: filenameResult.issuedAt, confidence: 0.35, source: 'filename-fallback' };
  return { issuedAt: null, confidence: 0, source: null };
}

function buildSupplierWarning(
  supplier: ResolvedSupplier,
  date: ResolvedDate,
  headerImageDetected: boolean,
  headerGarbled: boolean,
): string | null {
  if (supplier.name === null) {
    if (headerGarbled && !headerImageDetected) {
      return 'ترويسة الصفحة الأولى مشفّرة برموز غير مقروءة (PUA) — يحتاج الملف قراءة OCR للترويسة أو تأكيد الأدمن لاسم المورد.';
    }
    if (headerImageDetected && supplier.rejectedTitleCandidate) {
      return `تم رفض العنوان العام "${supplier.rejectedTitleCandidate}" — يوجد شعار/صورة في ترويسة الصفحة الأولى تحتاج مراجعة الأدمن أو OCR لتحديد اسم المورد.`;
    }
    if (headerImageDetected) {
      return 'تم اكتشاف صورة/شعار في ترويسة الصفحة الأولى دون نص لاسم المورد — يرجى إدخال اسم المورد أو تشغيل خدمة OCR.';
    }
    if (supplier.rejectedTitleCandidate) {
      return `تم رفض العنوان العام "${supplier.rejectedTitleCandidate}" لعدم كونه اسم مورد حقيقي — يرجى إدخال اسم المورد يدوياً.`;
    }
    return 'لم يُعثر على اسم المورد في نص الصفحة الأولى — يرجى مراجعة البيانات.';
  }
  if (supplier.source === 'filename-fallback' || date.source === 'filename-fallback') {
    return 'تم استنتاج المورد أو تاريخ الإصدار من اسم الملف فقط بثقة منخفضة — يرجى المراجعة والتأكيد.';
  }
  return null;
}

function collectHeaderPhones(firstPage: RawExtractedPage | undefined, explicit?: string[]): string[] {
  const pool = new Set<string>(explicit ?? firstPage?.headerPhones ?? []);
  if (firstPage) {
    const joined = [...firstPage.lines.slice(0, 14), ...(firstPage.footerLines ?? [])].join('\n');
    for (const phone of extractLibyanPhonesFromText(joined)) pool.add(phone);
  }
  return [...pool];
}

function buildMissingFirstPageMetadata(
  options: ExtractMetadataOptions,
  headerImageDetected: boolean,
  headerFingerprint: string | null,
  headerPhones: string[],
): FirstPageMetadata {
  const pdfInfoResult = extractFromPdfInfo(options.pdfInfo);
  const filenameResult = extractFromFilenameFallback(options.filename);
  const supplier = resolveSupplierLayers([], options, pdfInfoResult, filenameResult);
  const date = resolveIssueDateLayers([], [], options, pdfInfoResult, filenameResult);
  return {
    rawSupplierName: supplier.name,
    issuedAt: date.issuedAt,
    firstPageMetadataIncomplete: supplier.name === null || date.issuedAt === null || supplier.source === 'filename-fallback',
    supplierConfidence: supplier.confidence,
    supplierSource: supplier.source,
    issuedAtConfidence: date.confidence,
    issuedAtSource: date.source,
    supplierWarning: supplier.name ? null : 'لم تتوفر طبقة نص مقروءة للصفحة الأولى — يرجى مراجعة البيانات أو تشغيل OCR.',
    headerImageDetected,
    headerGarbled: Boolean(options.headerGarbled),
    headerFingerprint,
    headerPhones,
    rejectedTitleCandidate: supplier.rejectedTitleCandidate,
  };
}

export function extractFirstPageMetadata(
  pages: RawExtractedPage[],
  options: ExtractMetadataOptions = {},
): FirstPageMetadata {
  const firstPage = pages[0];
  const headerFingerprint = options.headerFingerprint ?? firstPage?.headerFingerprint ?? null;
  const headerPhones = collectHeaderPhones(firstPage, options.headerPhones);
  const headerImageDetected = Boolean(options.hasHeaderImage ?? firstPage?.hasHeaderImage);
  if (!firstPage) return buildMissingFirstPageMetadata(options, headerImageDetected, headerFingerprint, headerPhones);
  const { cleanLines, rawLinesForDate, skippedGarbled } = collectPreHeaderLines(firstPage);
  const headerGarbled = Boolean(options.headerGarbled ?? firstPage.headerGarbled ?? skippedGarbled);
  const pdfInfoResult = extractFromPdfInfo(options.pdfInfo);
  const filenameResult = extractFromFilenameFallback(options.filename);
  const supplier = resolveSupplierLayers(cleanLines, options, pdfInfoResult, filenameResult);
  const date = resolveIssueDateLayers(rawLinesForDate, pages, options, pdfInfoResult, filenameResult);
  const hasLowConfidenceFallback = supplier.source === 'filename-fallback' || date.source === 'filename-fallback';
  const garbledUnresolved = headerGarbled && (supplier.name === null || supplier.source === 'filename-fallback');
  return {
    rawSupplierName: supplier.name,
    issuedAt: date.issuedAt,
    firstPageMetadataIncomplete: supplier.name === null || date.issuedAt === null || hasLowConfidenceFallback || garbledUnresolved,
    supplierConfidence: supplier.confidence,
    supplierSource: supplier.source,
    issuedAtConfidence: date.confidence,
    issuedAtSource: date.source,
    supplierWarning: buildSupplierWarning(supplier, date, headerImageDetected, headerGarbled),
    headerImageDetected,
    headerGarbled,
    headerFingerprint,
    headerPhones,
    rejectedTitleCandidate: supplier.rejectedTitleCandidate,
  };
}
