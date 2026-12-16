import { NextRequest } from 'next/server';
import { forgotPasswordFlow } from '../../../../modules/auth/index';
import { ForgotPasswordRequestSchema } from '../../../../shared/contracts/index';
import { extractClientIp, jsonErr, jsonOk, parseJsonBody, validationErrorResponse } from '../_helpers';

export async function POST(req: NextRequest) {
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');
  const parsed = ForgotPasswordRequestSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse('يرجى التحقق من البيانات المدخلة');
  const result = await forgotPasswordFlow(parsed.data, extractClientIp(req));
  if (!result.ok) return jsonErr(result.error);
  return jsonOk(result.data);
}
