import { closeDbPool } from '../db/client';
import { ensureSeedDevAccount } from '../modules/auth/index';
import { createLogger } from '../shared/logger';

const logger = createLogger('seed-dev-user');

async function main() {
  const result = await ensureSeedDevAccount();
  logger.info('developer user seed executed', { seeded: result.seeded, phone: result.phone });
  await closeDbPool();
  process.exit(0);
}

void main().catch(async (error: unknown) => {
  logger.error('developer user seed failed', {
    error: error instanceof Error ? error.message : 'unknown error',
  });
  await closeDbPool();
  process.exit(1);
});
