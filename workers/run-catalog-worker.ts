import { createLogger } from '../shared/logger';
import { startCatalogWorker } from './catalog-worker';

const logger = createLogger('catalog-worker-cli');
const handle = startCatalogWorker();

function shutdown(signal: string): void {
  logger.info('Stopping catalog worker', { signal });
  handle.stop();
  setTimeout(() => {
    process.exit(0);
  }, 250).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
