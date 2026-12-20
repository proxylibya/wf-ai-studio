import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { runExtractionLabAnalysis } from '../../../../modules/extract/index';
import { normalizeSupplierName } from '../../../../modules/suppliers/index';
import { LIMITS } from '../../../../shared/constants';
import type { CatalogFileTypeDto } from '../../../../shared/contracts/index';

function detectFileType(filename: string): CatalogFileTypeDto | null {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return 'PDF';
  if (ext === '.xlsx' || ext === '.xls') return 'Excel';
  if (ext === '.docx' || ext === '.doc') return 'Word';
  return null;
}

function validateUploadEntry(fileEntry: FormDataEntryValue | null):
  | { ok: true; file: File; fileType: CatalogFileTypeDto }
  | { ok: false; response: NextResponse } {
  if (!(fileEntry instanceof File)) {
    return { ok: false, response: NextResponse.json({ ok: false, error: { code: 'MISSING_FILE', message: 'يرجى اختيار ملف كتالوج صالح.' } }, { status: 400 }) };
  }
  const fileType = detectFileType(fileEntry.name);
  if (!fileType) {
    return { ok: false, response: NextResponse.json({ ok: false, error: { code: 'UNSUPPORTED_TYPE', message: 'الصيغ المدعومة فقط: PDF، Excel (.xlsx/.xls)، Word (.docx/.doc).' } }, { status: 415 }) };
  }
  if (fileEntry.size === 0 || fileEntry.size > LIMITS.MAX_FILE_BYTES) {
    return { ok: false, response: NextResponse.json({ ok: false, error: { code: 'INVALID_SIZE', message: `حجم الملف يجب أن يكون أكبر من صفر وألا يتجاوز ${LIMITS.MAX_FILE_DISPLAY}.` } }, { status: 400 }) };
  }
  return { ok: true, file: fileEntry, fileType };
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const formData = await req.formData();
    const validation = validateUploadEntry(formData.get('file'));
    if (!validation.ok) return validation.response;
    const arrayBuffer = await validation.file.arrayBuffer();
    const result = await runExtractionLabAnalysis({
      filename: validation.file.name,
      fileType: validation.fileType,
      bytes: new Uint8Array(arrayBuffer),
      normalizeSupplier: normalizeSupplierName,
    });
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'تعذر تحليل الملف المرفوع.';
    return NextResponse.json({ ok: false, error: { code: 'LAB_UPLOAD_ERROR', message } }, { status: 500 });
  }
}
