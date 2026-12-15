import { afterEach } from 'vitest';
import { getEnv, resetEnvCacheForTests } from '../shared/env';

afterEach(() => {
  resetEnvCacheForTests();
});

const env = getEnv();
if (!env.TEST_DATABASE_URL.includes('test')) {
  throw new Error('TEST_DATABASE_URL must point to an isolated test database.');
}
