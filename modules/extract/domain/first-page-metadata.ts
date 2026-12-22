import type { MetadataSource } from '../../../shared/constants';
import {
  extractDateFromFooters,
  extractFromFilenameFallback,
  extractFromPdfInfo,
  hasGarbledOrReversedArabic,
  looksLikeTableHeader,
  parseIssueDateFromText,
  validateSupplierCandidate,
} from './metadata-layers';
import { normalizeDigitsAndSpaces } from './text-quality';
import type { FirstPageMetadata, PdfDocumentMetadata, RawExtractedPage } from './types';

export interface ExtractMetadataOptions {
  filename?: string | undefined;
  pdfInfo?: PdfDocumentMetadata | null | undefined;
  headerSupplierOverride?: string | null | undefined;
  headerIssuedAtOverride?: string | null | undefined;
  headerMetadataConfidence?: number | undefined;
}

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

function collectPreHeaderLines(firstPage: RawExtractedPage): { lines: string[]; skippedGarbled: boolean } {
  const preHeader: string[] = [];
  let skippedGarbled = false;
  for (const rawLine of firstPage.lines.slice(0, 12)) {
    const line = normalizeDigitsAndSpaces(rawLine);
    if (!line) continue;
    if (hasGarbledOrReversedArabic(line)) {
      skippedGarbled = true;
      continue;
    }
    if (looksLikeTableHeader(line)) break;
    preHeader.push(line);
  }
  return { lines: preHeader, skippedGarbled };
}

function pickLayer1Supplier(lines: string[]): ResolvedSupplier {
  const candidates = lines.slice(0, 10).map(normalizeDigitsAndSpaces).filter((l) => l.length >= 3);
  const explicit = candidates.find((l) => /^(?:المور[دّ]|الشركة\s*الموردة|شركة|مؤسسة|مكتب|معرض|توكيل)/.test(l));
  if (explicit) {
    const checked = validateSupplierCandidate(explicit);
    if (checked.valid) {
      return { name: checked.valid, confidence: 0.94, source: 'first-page-text', rejectedTitleCandidate: null };
    }
  }
  let rejectedTitleCandidate: string | null = null;
  for (const line of candidates) {
    const checked = validateSupplierCandidate(line);
    if (checked.rejectedTitle) rejectedTitleCandidate = rejectedTitleCandidate ?? checked.rejectedTitle;
    if (checked.valid) {
      return { name: checked.valid, confidence: 0.76, source: 'first-page-text', rejectedTitleCandidate };
    }
  }
  return { name: null, confidence: 0, source: null, rejectedTitleCandidate };
}

function resolveSupplierLayers(
  topLines: string[],
  options: ExtractMetadataOptions,
  pdfInfoResult: { supplier: string | null; issuedAt: Date | null },
  filenameResult: { supplier: string | null; issuedAt: Date | null },
): ResolvedSupplier {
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
  topLines: string[],
  pages: RawExtractedPage[],
  options: ExtractMetadataOptions,
  pdfInfoResult: { supplier: string | null; issuedAt: Date | null },
  filenameResult: { supplier: string | null; issuedAt: Date | null },
): ResolvedDate {
  const layer1 = parseIssueDateFromText(topLines.join('\n'));
  if (layer1) return { issuedAt: layer1, confidence: 0.95, source: 'first-page-text' };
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
): string | null {
  if (supplier.name === null) {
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

export function extractFirstPageMetadata(
  pages: RawExtractedPage[],
  options: ExtractMetadataOptions = {},
): FirstPageMetadata {
  const firstPage = pages[0];
  if (!firstPage) {
    return {
      rawSupplierName: null,
      issuedAt: null,
      firstPageMetadataIncomplete: true,
      supplierConfidence: 0,
      supplierSource: null,
      issuedAtConfidence: 0,
      issuedAtSource: null,
      supplierWarning: 'الملف فارغ أو لا يحتوي على صفحات.',
      headerImageDetected: false,
      rejectedTitleCandidate: null,
    };
  }
  const { lines: topLines, skippedGarbled } = collectPreHeaderLines(firstPage);
  const pdfInfoResult = extractFromPdfInfo(options.pdfInfo);
  const filenameResult = extractFromFilenameFallback(options.filename);
  const supplier = resolveSupplierLayers(topLines, options, pdfInfoResult, filenameResult);
  const date = resolveIssueDateLayers(topLines, pages, options, pdfInfoResult, filenameResult);
  const headerImageDetected = Boolean(firstPage.hasHeaderImage);
  const hasLowConfidenceFallback = supplier.source === 'filename-fallback' || date.source === 'filename-fallback';
  const garbledUnresolved = skippedGarbled && (supplier.name === null || supplier.source === 'filename-fallback');
  return {
    rawSupplierName: supplier.name,
    issuedAt: date.issuedAt,
    firstPageMetadataIncomplete: supplier.name === null || date.issuedAt === null || hasLowConfidenceFallback || garbledUnresolved,
    supplierConfidence: supplier.confidence,
    supplierSource: supplier.source,
    issuedAtConfidence: date.confidence,
    issuedAtSource: date.source,
    supplierWarning: buildSupplierWarning(supplier, date, headerImageDetected),
    headerImageDetected,
    rejectedTitleCandidate: supplier.rejectedTitleCandidate,
  };
}
