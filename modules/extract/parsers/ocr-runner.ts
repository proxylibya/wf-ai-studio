import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { getEnv } from '../../../shared/env';
import { assessPageTextQuality } from '../domain/text-quality';
import type { OcrRunner } from '../domain/types';

const execFileAsync = promisify(execFile);

async function renderPdfPageToPng(pdfPath: string, pageNumber: number, outPrefix: string): Promise<string[]> {
  await execFileAsync(
    'pdftoppm',
    ['-png', '-r', '200', '-f', String(pageNumber), '-l', String(pageNumber), pdfPath, outPrefix],
    { timeout: 60_000 },
  );
  const dir = path.dirname(outPrefix);
  const base = path.basename(outPrefix);
  const entries = await fs.readdir(dir);
  return entries
    .filter((name) => name.startsWith(base) && name.endsWith('.png'))
    .sort()
    .map((name) => path.join(dir, name));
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

export const runLocalTesseractOcr: OcrRunner = async ({ pageNumber, pdfBytes, imageBytesList }) => {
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
    for (const imgPath of imagePaths) {
      texts.push(await runTesseractOnImage(imgPath, ocrLang));
    }
    const combined = texts.join('\n').trim();
    const quality = assessPageTextQuality(combined);
    if (!quality.isAcceptable) {
      throw new Error(`فشل OCR المحلي في استخراج نص مقروء من الصفحة ${pageNumber}`);
    }
    return combined;
  } catch (err: unknown) {
    const code = err instanceof Error && 'code' in err ? String(err.code) : '';
    if (code === 'ENOENT') {
      throw new Error(`محرك OCR المحلي (Tesseract) غير متوفر على الخادم لمعالجة الصفحة ${pageNumber}`);
    }
    if (err instanceof Error && err.message.includes('الصفحة')) throw err;
    throw new Error(`فشل تشغيل OCR المحلي على الصفحة ${pageNumber}`);
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
};
