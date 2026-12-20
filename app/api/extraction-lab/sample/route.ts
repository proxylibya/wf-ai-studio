import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { runExtractionLabAnalysis } from '../../../../modules/extract/index';
import { normalizeSupplierName } from '../../../../modules/suppliers/index';
import type { ExtractionLabRunResponse } from '../../../../shared/contracts/index';

const SAMPLE_REL_PATH = path.join('public', 'assets', 'aistudio', '05_1285e62f.pdf');
const SAMPLE_FILENAME = '05_1285e62f.pdf';

let cachedSampleResult: ExtractionLabRunResponse | null = null;

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const refresh = req.nextUrl.searchParams.get('refresh') === '1';
    if (!refresh && cachedSampleResult) {
      return NextResponse.json({ ok: true, data: cachedSampleResult });
    }
    const fullPath = path.join(process.cwd(), SAMPLE_REL_PATH);
    const buffer = await readFile(fullPath);
    const result = await runExtractionLabAnalysis({
      filename: SAMPLE_FILENAME,
      fileType: 'PDF',
      bytes: new Uint8Array(buffer),
      normalizeSupplier: normalizeSupplierName,
    });
    cachedSampleResult = result;
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'تعذر تشغيل مختبر الاستخراج على ملف العينة.';
    return NextResponse.json(
      { ok: false, error: { code: 'LAB_SAMPLE_ERROR', message } },
      { status: 500 },
    );
  }
}
