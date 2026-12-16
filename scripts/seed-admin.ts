import { closeDbPool } from '../db/client';
import { ensureSeedAdminAccount } from '../modules/auth/index';
import { createLogger } from '../shared/logger';

const logger = createLogger('seed-admin');

async function main() {
  const result = await ensureSeedAdminAccount();
  logger.info('admin seed executed', { seeded: result.seeded, phone: result.phone });
  await closeDbPool();
  process.exit(0);
}

void main().catch(async (error: unknown) => {
  logger.error('admin seed failed', {
    error: error instanceof Error ? error.message : 'unknown error',
  });
  await closeDbPool();
  process.exit(1);
});
