import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1).default('postgresql://wafar:wafar@localhost:5432/wafar'),
  TEST_DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://wafar:wafar@localhost:5432/wafar_test'),
  AUTH_SECRET: z.string().min(16).default('development-secret-key-change-before-prod'),
  ADMIN_SEED_PHONE: z.string().default('+218910000000'),
  ADMIN_SEED_PASSWORD: z.string().default('ChangeMeOnFirstLogin!123'),
  S3_ENDPOINT: z.string().url().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('wafar-catalogs'),
  S3_ACCESS_KEY: z.string().default('minioadmin'),
  S3_SECRET_KEY: z.string().default('minioadmin'),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('true'),
  SMS_PROVIDER: z.enum(['fake', 'http']).default('fake'),
  SMS_API_URL: z.string().default(''),
  SMS_API_KEY: z.string().default(''),
  SMS_SENDER_ID: z.string().default('Wafar'),
  OCR_LANG: z.string().default('ara+eng'),
  EXTRACTOR_SERVICE_URL: z.string().default(''),
  EXTRACTOR_TIMEOUT_MS: z.coerce.number().int().positive().default(180_000),
  GEMINI_API_KEY: z.string().default(''),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

let cachedEnv: AppEnv | null = null;
let envOverrideForTests: Partial<AppEnv> | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  cachedEnv = envOverrideForTests ? { ...parsed.data, ...envOverrideForTests } : parsed.data;
  return cachedEnv;
}

export function setEnvOverrideForTests(override: Partial<AppEnv> | null): void {
  envOverrideForTests = override;
  cachedEnv = null;
}

export function resetEnvCacheForTests(): void {
  envOverrideForTests = null;
  cachedEnv = null;
}
