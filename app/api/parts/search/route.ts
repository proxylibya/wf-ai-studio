import { NextRequest } from 'next/server';
import { requireMerchantSession } from '../../../../modules/auth/index';
import { searchParts } from '../../../../modules/parts/index';
import { PartSearchQuerySchema } from '../../../../shared/contracts/index';
import { jsonOk, validationErrorResponse } from '../../auth/_helpers';

function parseSearchParams(sp: URLSearchParams) {
  const supplierValues = sp
    .getAll('supplier')
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean);

  const pageRaw = sp.get('page');
  const pageSizeRaw = sp.get('pageSize');
  return PartSearchQuerySchema.safeParse({
    q: sp.get('q') ?? undefined,
    file: sp.get('file') || undefined,
    family: sp.get('family') || undefined,
    model: sp.get('model') || undefined,
    type: sp.get('type') || undefined,
    supplier: supplierValues,
    minPrice: sp.get('minPrice') || undefined,
    maxPrice: sp.get('maxPrice') || undefined,
    sort: sp.get('sort') || undefined,
    dir: sp.get('dir') || undefined,
    page: pageRaw ? Number(pageRaw) : undefined,
    pageSize: pageSizeRaw ? Number(pageSizeRaw) : undefined,
  });
}

export async function GET(req: NextRequest) {
  const parsed = parseSearchParams(req.nextUrl.searchParams);
  if (!parsed.success) {
    return validationErrorResponse('معاملات البحث غير صالحة');
  }
  const auth = await requireMerchantSession(req.headers.get('cookie'));
  const viewer = auth.ok ? 'merchant' : 'guest';
  const result = await searchParts(parsed.data, viewer);
  return jsonOk(result);
}
