import { normalizePhone, RateLimitRepository, verifyFormBotGuard } from '../../auth/index';
import type { AdminListQuery, SubmitContactRequest } from '../../../shared/contracts/index';
import { createApiError, type ApiError } from '../../../shared/errors';
import { createLogger } from '../../../shared/logger';
import { ContactRepository, type ContactMessageRecord } from '../repository/contact-repository';

const logger = createLogger('support');
const CONTACT_RATE_MAX = 5;
const CONTACT_RATE_WINDOW_MS = 10 * 60 * 1000;

export type SubmitContactServiceResult =
  | { ok: true; record: ContactMessageRecord; message: string }
  | { ok: false; error: ApiError };

export interface SubmitContactDeps {
  repo?: ContactRepository;
  rateLimiter?: RateLimitRepository;
  nowMs?: number | undefined;
}

export async function submitContactMessage(
  input: SubmitContactRequest,
  clientIp: string,
  deps: SubmitContactDeps = {},
): Promise<SubmitContactServiceResult> {
  const botError = verifyFormBotGuard({
    website: input.website,
    formStartedAt: input.formStartedAt,
    ...(deps.nowMs !== undefined ? { nowMs: deps.nowMs } : {}),
  });
  if (botError) return { ok: false, error: botError };
  const limiter = deps.rateLimiter ?? new RateLimitRepository(CONTACT_RATE_WINDOW_MS, CONTACT_RATE_MAX);
  const rateError = await limiter.consume(`contact:${clientIp}`, deps.nowMs);
  if (rateError) return { ok: false, error: rateError };
  const phoneRes = normalizePhone(input.phone);
  if (!phoneRes.ok) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'رقم الهاتف يجب أن يكون ليبيا بصيغة +218'),
    };
  }
  const repo = deps.repo ?? new ContactRepository();
  const record = await repo.create({
    name: input.name.trim(),
    phone: phoneRes.phone,
    body: input.body.trim(),
  });
  logger.info('Contact message submitted', { messageId: record.id });
  return { ok: true, record, message: 'تم استلام رسالتك بنجاح، سيتواصل معك فريق الدعم قريبا' };
}

export async function adminListContactMessages(
  query: AdminListQuery,
  repo: ContactRepository = new ContactRepository(),
): Promise<{ items: ContactMessageRecord[]; totalCount: number }> {
  return repo.listAll(query);
}

export async function countContactMessages(
  repo: ContactRepository = new ContactRepository(),
): Promise<number> {
  return repo.countAll();
}
