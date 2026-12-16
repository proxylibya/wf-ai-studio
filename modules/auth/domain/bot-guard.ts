import { createApiError, type ApiError } from '../../../shared/errors';

const MIN_FORM_FILL_MS = 1500;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_ATTEMPTS = 20;

export interface BotGuardInput {
  website?: string | undefined;
  formStartedAt: number;
  nowMs?: number | undefined;
}

export function verifyFormBotGuard(input: BotGuardInput): ApiError | null {
  if (input.website && input.website.trim().length > 0) {
    return createApiError('VALIDATION_ERROR', 'طلب غير صالح');
  }
  const now = input.nowMs ?? Date.now();
  if (!Number.isFinite(input.formStartedAt) || now - input.formStartedAt < MIN_FORM_FILL_MS) {
    return createApiError('RATE_LIMITED', 'يرجى الانتظار لحظة ثم المحاولة مجددا');
  }
  return null;
}

export class RateLimitRepository {
  private readonly buckets = new Map<string, number[]>();

  async consume(key: string): Promise<ApiError | null> {
    const now = Date.now();
    const history = (this.buckets.get(key) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
    if (history.length >= RATE_MAX_ATTEMPTS) {
      return createApiError('RATE_LIMITED', 'تم تجاوز حد المحاولات، حاول لاحقا');
    }
    history.push(now);
    this.buckets.set(key, history);
    return null;
  }
}
