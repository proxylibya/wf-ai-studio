import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { getEnv } from '../../../shared/env';
import { createLogger } from '../../../shared/logger';
import { extractFirstPageMetadata } from '../domain/first-page-metadata';
import { assessPageTextQuality } from '../domain/text-quality';
import type { HeaderMetadataOcrRunner, HeaderOcrMetadataResult, OcrRunner } from '../domain/types';
import { extractHeaderMetadataViaGeminiVision, extractPdfPageViaGeminiVision, isGeminiVisionConfigured } from './gemini-vision-ocr';
import { cropPdfHeaderFooterPdf, extractPdfPageSlice } from './pdf-cropper';

const execFileAsync = promisify(execFile);
const logger = createLogger('extract-ocr-runner');
let cachedLocalTesseractAvailable: boolean | null = null;

export async function hasLocalTesseractBinary(): Promise<boolean> {
  if (cachedLocalTesseractAvailable !== null) return cachedLocalTesseractAvailable;
  try {
    await execFileAsync('tesseract', ['--version'], { timeout: 5000 });
    await execFileAsync('pdftoppm', ['-v'], { timeout: 5000 });
    cachedLocalTesseractAvailable = true;
  } catch {
    cachedLocalTesseractAvailable = false;
  }
  return cachedLocalTesseractAvailable;
}

async function renderPdfPageToPng(pdfPath: string, pageNumber: number, outPrefix: string): Promise<string[]> {
  await execFileAsync(
    'pdftoppm',
    ['-png', '-r', '200', '-f', String(pageNumber), '-l', String(pageNumber), pdfPath, outPrefix],
    { timeout: 60_000 },
  );
  const dir = path.dirname(outPrefix);
  const base = path.basename(outPrefix);
  const entries = await fs.readdir(dir);
  return entries.filter((name) => name.startsWith(base) && name.endsWith('.png')).sort().map((n) => path.join(dir, n));
}

async function writeFallbackImageFiles(workDir: string, imageBytesList: Uint8Array[]): Promise<string[]> {
  const paths: string[] = [];
  for (let i = 0; i < imageBytesList.length; i += 1) {
    const img = imageBytesList[i];
    if (!img || img.byteLength < 8) continue;
    const p = path.join(workDir, `embedded-${i}.bin`);
    await fs.writeFile(p, img);
    paths.push(p);
  }
  return paths;
}

async function runTesseractOnImage(imagePath: string, ocrLang: string): Promise<string> {
  const { stdout } = await execFileAsync(
    'tesseract',
    [imagePath, 'stdout', '-l', ocrLang, '--psm', '6'],
    { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 },
  );
  return stdout;
}

const runLocalTesseractOcr: OcrRunner = async ({ pageNumber, pdfBytes, imageBytesList }) => {
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wafar-ocr-'));
  const pdfPath = path.join(workDir, 'page.pdf');
  const outPrefix = path.join(workDir, 'rendered');
  const ocrLang = getEnv().OCR_LANG;
  try {
    await fs.writeFile(pdfPath, pdfBytes);
    let imagePaths: string[] = [];
    try {
      imagePaths = await renderPdfPageToPng(pdfPath, pageNumber, outPrefix);
    } catch {
      imagePaths = await writeFallbackImageFiles(workDir, imageBytesList);
    }
    if (imagePaths.length === 0) {
      throw new Error(`تعذر تصيير الصفحة ${pageNumber} لتمريرها إلى OCR المحلي`);
    }
    const texts: string[] = [];
    for (const imgPath of imagePaths) texts.push(await runTesseractOnImage(imgPath, ocrLang));
    const combined = texts.join('\n').trim();
    const quality = assessPageTextQuality(combined);
    if (!quality.isAcceptable) {
      throw new Error(`فشل OCR المحلي في استخراج نص مقروء من الصفحة ${pageNumber}`);
    }
    return combined;
  } catch (err: unknown) {
    const code = err instanceof Error && 'code' in err ? String(err.code) : '';
    if (code === 'ENOENT') throw new Error(`محرك OCR المحلي (Tesseract) غير متوفر على الخادم لمعالجة الصفحة ${pageNumber}`);
    if (err instanceof Error && err.message.includes('الصفحة')) throw err;
    throw new Error(`فشل تشغيل OCR المحلي على الصفحة ${pageNumber}`);
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
};

export const runHybridOcr: OcrRunner = async ({ pageNumber, pdfBytes, preSlicedPdfBytes, imageBytesList }) => {
  const singlePagePdf = preSlicedPdfBytes ?? (await extractPdfPageSlice(pdfBytes, [pageNumber]));
  const localAvailable = await hasLocalTesseractBinary();
  if (!localAvailable) {
    if (!isGeminiVisionConfigured()) {
      throw new Error(`محرك OCR المحلي (Tesseract) غير متوفر ولم يتم تفعيل البديل البصري السحابي لمعالجة الصفحة ${pageNumber}`);
    }
    logger.info('Local Tesseract unavailable; using Gemini Vision OCR for page', { pageNumber });
    return extractPdfPageViaGeminiVision({ pageNumber, pagePdfBytes: singlePagePdf });
  }
  try {
    return await runLocalTesseractOcr({ pageNumber: 1, pdfBytes: singlePagePdf, imageBytesList });
  } catch (localErr: unknown) {
    if (!isGeminiVisionConfigured()) {
      const reason = localErr instanceof Error ? localErr.message : 'تعذر القراءة المحلية';
      throw new Error(`${reason} — كما لم يتم تفعيل البديل البصري السحابي (يحتاج معالجة OCR / مراجعة)`);
    }
    logger.info('Falling back to Gemini Vision OCR for page', { pageNumber });
    return extractPdfPageViaGeminiVision({ pageNumber, pagePdfBytes: singlePagePdf });
  }
};

async function tryLocalCroppedHeaderTesseract(croppedPdfBytes: Uint8Array): Promise<HeaderOcrMetadataResult | null> {
  try {
    const headerText = await runLocalTesseractOcr({ pageNumber: 1, pdfBytes: croppedPdfBytes, imageBytesList: [] });
    let footerText = '';
    try {
      footerText = await runLocalTesseractOcr({ pageNumber: 2, pdfBytes: croppedPdfBytes, imageBytesList: [] });
    } catch (err: unknown) {
      logger.info('Optional footer local OCR skipped', { reason: err instanceof Error ? err.message : String(err) });
    }
    const meta = extractFirstPageMetadata([
      {
        pageNumber: 1,
        lines: headerText.split(/\r?\n/).filter((l) => l.trim().length > 0),
        footerLines: footerText.split(/\r?\n/).filter((l) => l.trim().length > 0),
        rows: [],
        usedOcr: true,
      },
    ]);
    if (!meta.rawSupplierName && !meta.issuedAt) return null;
    return {
      supplierName: meta.rawSupplierName,
      issuedAt: meta.issuedAt ? meta.issuedAt.toISOString().slice(0, 10) : null,
      confidence: meta.supplierConfidence ?? 0.8,
    };
  } catch {
    return null;
  }
}

export async function extractHeaderMetadataWithFallback(input: {
  pdfBytes: Uint8Array;
  filename: string;
  customRunner?: HeaderMetadataOcrRunner;
}): Promise<HeaderOcrMetadataResult | null> {
  try {
    const croppedPdfBytes = await cropPdfHeaderFooterPdf(input.pdfBytes);
    if (input.customRunner) {
      return await input.customRunner({ croppedPdfBytes, filename: input.filename });
    }
    if (await hasLocalTesseractBinary()) {
      const localResult = await tryLocalCroppedHeaderTesseract(croppedPdfBytes);
      if (localResult) return localResult;
    }
    if (!isGeminiVisionConfigured()) return null;
    return await extractHeaderMetadataViaGeminiVision({ croppedPdfBytes, filename: input.filename });
  } catch (err: unknown) {
    logger.warn('Layer 2 cropped header OCR failed safely', {
      filename: input.filename,
      reason: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
