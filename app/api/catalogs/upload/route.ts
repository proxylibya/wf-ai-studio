import { NextRequest, NextResponse } from 'next/server';
import { kickCatalogQueue, uploadCatalog } from '../../../../modules/catalogs/index';
import { LIMITS } from '../../../../shared/constants';
import type { UploadCatalogSuccess, UploadDuplicateErrorResponse } from '../../../../shared/contracts/index';
import { createApiError } from '../../../../shared/errors';
import { jsonErr, jsonOk } from '../../auth/_helpers';
import { guardMerchantRequest, toCatalogItemDto } from '../_dto';

export const runtime = 'nodejs';

async function readUploadedFile(req: NextRequest): Promise<{ file: File } | { response: NextResponse }> {
  const rawLength = req.headers.get('content-length');
  if (rawLength && Number(rawLength) > LIMITS.MAX_FILE_BYTES + 2 * 1024 * 1024) {
    return { response: jsonErr(createApiError('FILE_TOO_LARGE', 'حجم الملف يتجاوز الحد المسموح 100MB')) };
  }
  try {
    const form = await req.formData();
    const entry = form.get('file');
    if (!(entry instanceof File)) {
      return { response: jsonErr(createApiError('VALIDATION_ERROR', 'يرجى اختيار ملف للرفع')) };
    }
    return { file: entry };
  } catch {
    return { response: jsonErr(createApiError('VALIDATION_ERROR', 'تعذر قراءة بيانات الملف المرفوع')) };
  }
}

export async function POST(req: NextRequest) {
  const auth = await guardMerchantRequest(req, true);
  if (!auth.ok) return auth.response;
  const parsedFile = await readUploadedFile(req);
  if ('response' in parsedFile) return parsedFile.response;
  const bytes = new Uint8Array(await parsedFile.file.arrayBuffer());
  const result = await uploadCatalog({
    userId: auth.userId,
    filename: parsedFile.file.name,
    mimeType: parsedFile.file.type,
    bytes,
  });
  if (!result.ok) {
    if (result.duplicateOf) {
      const payload: UploadDuplicateErrorResponse = {
        ok: false,
        error: result.error,
        duplicateOf: result.duplicateOf,
      };
      return NextResponse.json(payload, { status: 409 });
    }
    return jsonErr(result.error);
  }
  kickCatalogQueue();
  const data: UploadCatalogSuccess = {
    catalog: toCatalogItemDto(result.catalog),
    quota: result.quota,
  };
  return jsonOk(data);
}
