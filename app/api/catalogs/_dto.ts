import { NextRequest, NextResponse } from 'next/server';
import { requireMerchantSession } from '../../../modules/auth/index';
import type { CatalogRecord } from '../../../modules/catalogs/index';
import {
  CatalogIdParamsSchema,
  type CatalogItemDto,
  type PublicCatalogItemDto,
} from '../../../shared/contracts/index';
import { createApiError } from '../../../shared/errors';
import { jsonErr } from '../auth/_helpers';

export function toCatalogItemDto(row: CatalogRecord): CatalogItemDto {
  return {
    id: row.id,
    originalFilename: row.originalFilename,
    fileType: row.fileType,
    fileSizeBytes: row.fileSizeBytes,
    status: row.status,
    supplierName: row.supplierName,
    partsCount: row.partsCount,
    issuedAt: row.issuedAt ? row.issuedAt.toISOString() : null,
    firstPageMetadataIncomplete: row.firstPageMetadataIncomplete,
    supplierSource: row.supplierSource,
    issuedAtSource: row.issuedAtSource,
    supplierWarning: row.supplierWarning,
    uploadedAt: row.uploadedAt.toISOString(),
    processingError: row.processingError,
  };
}

export function toPublicCatalogDto(row: CatalogRecord): PublicCatalogItemDto {
  return {
    id: row.id,
    originalFilename: row.originalFilename,
    fileType: row.fileType,
    supplierName: row.supplierName,
    partsCount: row.partsCount,
    issuedAt: row.issuedAt ? row.issuedAt.toISOString() : null,
    uploadedAt: row.uploadedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function verifySameOriginIfPresent(req: NextRequest): NextResponse | null {
  const origin = req.headers.get('origin');
  if (!origin) return null;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!host) return null;
  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      return jsonErr(createApiError('FORBIDDEN', 'مصدر الطلب غير مصرح به'));
    }
  } catch {
    return jsonErr(createApiError('FORBIDDEN', 'مصدر الطلب غير صالح'));
  }
  return null;
}

export async function guardMerchantRequest(
  req: NextRequest,
  checkOrigin: boolean = false,
): Promise<{ ok: true; userId: string } | { ok: false; response: NextResponse }> {
  if (checkOrigin) {
    const originErr = verifySameOriginIfPresent(req);
    if (originErr) return { ok: false, response: originErr };
  }
  const guard = await requireMerchantSession(req.headers.get('cookie'));
  if (!guard.ok) {
    return { ok: false, response: jsonErr(guard.error) };
  }
  return { ok: true, userId: guard.user.id };
}

export async function guardMerchantCatalogAction(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<{ ok: true; userId: string; catalogId: string } | { ok: false; response: NextResponse }> {
  const auth = await guardMerchantRequest(req, true);
  if (!auth.ok) return auth;
  const parsed = CatalogIdParamsSchema.safeParse(await context.params);
  if (!parsed.success) {
    return {
      ok: false,
      response: jsonErr(createApiError('VALIDATION_ERROR', 'معرف الملف غير صالح')),
    };
  }
  return { ok: true, userId: auth.userId, catalogId: parsed.data.id };
}
