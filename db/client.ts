import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { getEnv } from '../shared/env';
import * as schema from './schema/index';

export type WafarDb = NodePgDatabase<typeof schema>;

declare global {
  var __wafarPool: Pool | undefined;
}

function getPool(): Pool {
  if (!globalThis.__wafarPool) {
    const env = getEnv();
    globalThis.__wafarPool = new Pool({ connectionString: env.DATABASE_URL });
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
