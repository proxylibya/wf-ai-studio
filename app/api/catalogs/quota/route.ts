import { NextRequest } from 'next/server';
import { getUserQuotaSummary } from '../../../../modules/catalogs/index';
import { jsonOk } from '../../auth/_helpers';
import { guardMerchantRequest } from '../_dto';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await guardMerchantRequest(req);
  if (!auth.ok) return auth.response;
  const quota = await getUserQuotaSummary(auth.userId);
  return jsonOk(quota);
}
