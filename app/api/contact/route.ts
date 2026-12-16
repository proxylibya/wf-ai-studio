import { NextRequest } from 'next/server';
import { getContactSettings } from '../../../modules/admin/index';
import { submitContactMessage } from '../../../modules/support/index';
import { SubmitContactRequestSchema } from '../../../shared/contracts/index';
import {
  extractClientIp,
  jsonErr,
  jsonOk,
  parseJsonBody,
  validationErrorResponse,
} from '../auth/_helpers';

export const runtime = 'nodejs';

export async function GET() {
  const settings = await getContactSettings();
  return jsonOk(settings);
}

export async function POST(req: NextRequest) {
  const body = await parseJsonBody(req);
  if (!body) return validationErrorResponse('بيانات الطلب غير صالحة');

  const parsed = SubmitContactRequestSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse('يرجى التحقق من جميع الحقول المطلوبة وصيغة النص');
  }

  const result = await submitContactMessage(parsed.data, extractClientIp(req));
  if (!result.ok) return jsonErr(result.error);
  return jsonOk({ id: result.record.id, message: result.message });
}
