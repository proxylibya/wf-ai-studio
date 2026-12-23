import { NextRequest } from 'next/server';
import { requireMerchantSession } from '../../../modules/auth/index';
import { addBookmark, listBookmarks, type BookmarkRecord } from '../../../modules/bookmarks/index';
import { getPartsByIds, type CartPartSummary } from '../../../modules/parts/index';
import { getSupplierNames } from '../../../modules/suppliers/index';
import { LIMITS } from '../../../shared/constants';
import {
  AddBookmarkRequestSchema,
  type BookmarkPartItemDto,
  type CartListResponse,
} from '../../../shared/contracts/index';
import { createApiError } from '../../../shared/errors';
import { jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../auth/_helpers';

export const runtime = 'nodejs';

function buildCartItem(
  record: BookmarkRecord,
  part: CartPartSummary,
  supplierNames: Map<string, string>,
): BookmarkPartItemDto {
  return {
    id: record.id,
    partId: part.id,
    catalogId: part.catalogId,
    supplierId: part.supplierId ?? '',
    itemNumber: part.itemNumber,
    itemName: part.itemName,
    carModel: part.carModel,
    originalNumber: part.originalNumber,
    type: part.type,
    supplierName: part.supplierId ? (supplierNames.get(part.supplierId) ?? 'غير محدد') : 'غير محدد',
    family: part.family,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireMerchantSession(req.headers.get('cookie'));
  if (!auth.ok) return jsonErr(auth.error);

  const records = await listBookmarks(auth.user.id);
  const summaries = await getPartsByIds(records.map((r) => r.partId));
  const supplierIds = summaries.map((s) => s.supplierId).filter((id): id is string => id !== null);
  const supplierNames = await getSupplierNames(supplierIds);
  const partMap = new Map(summaries.map((s) => [s.id, s]));

  const items: BookmarkPartItemDto[] = [];
  for (const record of records) {
    const part = partMap.get(record.partId);
    if (part) items.push(buildCartItem(record, part, supplierNames));
  }

  const response: CartListResponse = {
    items,
    partIds: records.map((r) => r.partId),
    count: records.length,
    limit: LIMITS.CART_MAX,
  };
  return jsonOk(response);
}

export async function POST(req: NextRequest) {
  const auth = await requireMerchantSession(req.headers.get('cookie'));
  if (!auth.ok) return jsonErr(auth.error);

  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = AddBookmarkRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse('معرف القطعة غير صالح');

  const found = await getPartsByIds([parsed.data.partId]);
  if (found.length === 0) {
    return jsonErr(createApiError('NOT_FOUND', 'القطعة غير موجودة أو لم تعد متاحة'));
  }

  const result = await addBookmark(auth.user.id, parsed.data.partId);
  if (!result.ok) return jsonErr(result.error);
  return jsonOk(result.data);
}
