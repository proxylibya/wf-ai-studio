import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { LegacyOfficeConverter } from '../domain/types';

const execFileAsync = promisify(execFile);

export const convertLegacyOfficeFile: LegacyOfficeConverter = async ({ extension, bytes }) => {
  const targetExt = extension === '.xls' ? 'xlsx' : 'docx';
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wafar-office-'));
  const inputPath = path.join(workDir, `input${extension}`);
  const outputPath = path.join(workDir, `input.${targetExt}`);
  try {
    await fs.writeFile(inputPath, bytes);
    await execFileAsync(
      'soffice',
      ['--headless', '--convert-to', targetExt, '--outdir', workDir, inputPath],
      { timeout: 60_000 },
    );
    const converted = await fs.readFile(outputPath);
    return new Uint8Array(converted);
  } catch (err: unknown) {
    const code = err instanceof Error && 'code' in err ? String(err.code) : '';
    if (code === 'ENOENT') {
      throw new Error(`تحويل ملفات ${extension} القديمة يتطلب توفر LibreOffice محليًا على الخادم`);
    }
    throw new Error(`تعذر تحويل الملف القديم (${extension}) لاستخراج بياناته`);
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
};
