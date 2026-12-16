import { claimAndProcessPendingCatalogTask } from '../modules/catalogs/index';
import { createLogger } from '../shared/logger';

const logger = createLogger('catalog-worker');
const DEFAULT_CONCURRENCY = 2;
const POLL_INTERVAL_MS = 2000;

export interface CatalogWorkerHandle {
  stop: () => void;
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
  logger.info('Catalog worker started', { concurrency: safeCount, pollMs: POLL_INTERVAL_MS });

  return {
    stop: () => {
      stopped = true;
    },
  };
}
