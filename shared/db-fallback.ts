import { getEnv, hasExplicitDatabaseUrl, isMemoryFallbackExplicitlyDisabled } from './env';
import type { Logger } from './logger';

const AI_STUDIO_PREVIEW_URL_RE = /^https:\/\/ais-(?:dev|pre)-/;

function isAiStudioPreviewWithoutDb(env: ReturnType<typeof getEnv>): boolean {
  if (env.NODE_ENV !== 'development') return false;
  if (isMemoryFallbackExplicitlyDisabled()) return false;
  if (hasExplicitDatabaseUrl()) return false;
  return AI_STUDIO_PREVIEW_URL_RE.test(env.APP_URL);
}

export function isMemoryFallbackEnabled(): boolean {
  const env = getEnv();
  return (
    env.NODE_ENV === 'test' ||
    env.ALLOW_MEMORY_FALLBACK === 'true' ||
    isAiStudioPreviewWithoutDb(env)
  );
}

export function extractErrorMeta(err: unknown): { reason: string; code?: string } {
  if (err instanceof Error) {
    const code = 'code' in err && typeof err.code === 'string' ? err.code : undefined;
    return { reason: err.message, ...(code ? { code } : {}) };
  }
  return { reason: String(err) };
}

export function handleRepositoryFallback(logger: Logger, operation: string, err: unknown): void {
  const meta = extractErrorMeta(err);
  if (isMemoryFallbackEnabled()) {
    logger.warn(`${operation} falling back to in-memory store (explicit fallback mode)`, meta);
    return;
  }
  logger.error(`${operation} failed; silent in-memory fallback is disabled`, meta);
  throw err;
}
