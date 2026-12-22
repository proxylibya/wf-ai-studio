import { NextRequest } from 'next/server';
import { ensureSeedDevAccount, signInWithScope } from '../../../../modules/auth/index';
import { SignInRequestSchema } from '../../../../shared/contracts/index';
import { extractClientIp, jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../_helpers';

export async function POST(req: NextRequest) {
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = SignInRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse('رقم الهاتف أو كلمة المرور غير صحيحة');
  await ensureSeedDevAccount();
  const result = await signInWithScope(parsed.data, 'merchant', extractClientIp(req));
  if (!result.ok) return jsonErr(result.error);
  return jsonOk(result.data, result.setCookieHeader);
}
