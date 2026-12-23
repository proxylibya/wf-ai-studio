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
  const elapsed = now - input.formStartedAt;
  if (!Number.isFinite(input.formStartedAt) || (elapsed >= 0 && elapsed < MIN_FORM_FILL_MS)) {
    return createApiError('RATE_LIMITED', 'يرجى الانتظار لحظة ثم المحاولة مجددا');
  }
  return null;
}

export class RateLimitRepository {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number = RATE_WINDOW_MS,
    private readonly maxAttempts: number = RATE_MAX_ATTEMPTS,
  ) {}

  async consume(key: string, nowMs: number = Date.now()): Promise<ApiError | null> {
    const now = nowMs;
    const history = (this.buckets.get(key) ?? []).filter((ts) => now - ts < this.windowMs);
    if (history.length >= this.maxAttempts) {
      return createApiError('RATE_LIMITED', 'تم تجاوز حد المحاولات، حاول لاحقا');
    }
    history.push(now);
    this.buckets.set(key, history);
    return null;
  }
}
