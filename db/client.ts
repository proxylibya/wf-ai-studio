import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { getEnv } from '../shared/env';
import { createLogger } from '../shared/logger';
import * as schema from './schema/index';

export type WafarDb = NodePgDatabase<typeof schema>;

const logger = createLogger('db-client');

declare global {
  var __wafarPool: Pool | undefined;
}

function getPool(): Pool {
  if (!globalThis.__wafarPool) {
    const env = getEnv();
    const pool = new Pool({
      connectionString: env.DATABASE_URL,
      connectionTimeoutMillis: 1500,
    });
    pool.on('error', (err: Error) => {
      logger.error('PostgreSQL pool error', { reason: err.message });
    });
    globalThis.__wafarPool = pool;
  }
  return globalThis.__wafarPool;
}

export function getDb(): WafarDb {
  return drizzle(getPool(), { schema });
}

export async function closeDbPool(): Promise<void> {
  if (globalThis.__wafarPool) {
    await globalThis.__wafarPool.end();
    globalThis.__wafarPool = undefined;
  }
}
