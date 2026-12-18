import {
  claimAndProcessPendingCatalogTask,
  purgeExpiredCatalogs,
  type PurgeExpiredCatalogsResult,
} from '../modules/catalogs/index';
import { createLogger } from '../shared/logger';

const logger = createLogger('catalog-worker');
const DEFAULT_CONCURRENCY = 2;
const POLL_INTERVAL_MS = 2000;
const DAILY_RETENTION_MS = 24 * 60 * 60 * 1000;

export interface CatalogWorkerHandle {
  stop: () => void;
}

export async function runDailyRetention(now: Date = new Date()): Promise<PurgeExpiredCatalogsResult> {
  return purgeExpiredCatalogs({ now });
}

function scheduleRetentionJob(isStopped: () => boolean): ReturnType<typeof setInterval> {
  let running = false;
  const execute = async () => {
    if (running || isStopped()) return;
    running = true;
    try {
      await runDailyRetention();
    } catch (err: unknown) {
      logger.error('Daily retention tick failed', {
        reason: err instanceof Error ? err.message : 'unknown',
      });
    } finally {
      running = false;
    }
  };
  void execute();
  return setInterval(() => {
    void execute();
  }, DAILY_RETENTION_MS);
}

export function startCatalogWorker(concurrency: number = DEFAULT_CONCURRENCY): CatalogWorkerHandle {
  const safeCount = Math.min(4, Math.max(2, concurrency));
  let stopped = false;

  async function loop(workerIndex: number): Promise<void> {
    while (!stopped) {
      try {
        const processed = await claimAndProcessPendingCatalogTask();
        if (!processed) {
          await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        }
      } catch (err: unknown) {
        logger.error('Worker tick failed', {
          workerIndex,
          reason: err instanceof Error ? err.message : 'unknown',
        });
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }
    }
  }

  for (let i = 0; i < safeCount; i += 1) {
    void loop(i);
  }
  const retentionTimer = scheduleRetentionJob(() => stopped);
  logger.info('Catalog worker started', { concurrency: safeCount, pollMs: POLL_INTERVAL_MS });

  return {
    stop: () => {
      stopped = true;
      clearInterval(retentionTimer);
    },
  };
}
