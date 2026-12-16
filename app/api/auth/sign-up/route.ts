import { NextRequest } from 'next/server';
import { signUpMerchant } from '../../../../modules/auth/index';
import { SignUpRequestSchema } from '../../../../shared/contracts/index';
import { extractClientIp, jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../_helpers';

export async function POST(req: NextRequest) {
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = SignUpRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse('يرجى التحقق من جميع الحقول المطلوبة');
  const result = await signUpMerchant(parsed.data, extractClientIp(req));
  if (!result.ok) return jsonErr(result.error);
  return jsonOk(result.data, result.setCookieHeader);
}
