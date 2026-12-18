import { purgeExpiredCatalogs } from '../modules/catalogs/index';
import { createLogger } from '../shared/logger';

const logger = createLogger('run-retention');

async function main() {
  const result = await purgeExpiredCatalogs();
  logger.info('Standalone retention run finished', {
    cutoff: result.cutoff,
    deletedCount: result.deletedCount,
  });
}

void main().catch((err: unknown) => {
  logger.error('Standalone retention run failed', {
    reason: err instanceof Error ? err.message : 'unknown',
  });
  process.exitCode = 1;
});
