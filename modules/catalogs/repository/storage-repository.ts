import { handleRepositoryFallback } from '../../../shared/db-fallback';
import { getEnv } from '../../../shared/env';
import { createLogger } from '../../../shared/logger';
import { buildSignedS3Request, type S3SignedRequestInput } from './s3-signer';

const logger = createLogger('catalogs-storage');

export interface CatalogStorage {
  putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  hasObject(key: string): Promise<boolean>;
  getObject(key: string): Promise<Uint8Array | null>;
  deleteObject(key: string): Promise<void>;
}

declare global {
  var __wafarObjectStorage: Map<string, Uint8Array> | undefined;
}

const memoryObjects = (globalThis.__wafarObjectStorage ??= new Map<string, Uint8Array>());

function buildBaseConfig(): Omit<S3SignedRequestInput, 'method' | 'key' | 'body' | 'contentType'> {
  const env = getEnv();
  return {
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
    accessKey: env.S3_ACCESS_KEY,
    secretKey: env.S3_SECRET_KEY,
  };
}

async function sendS3(method: S3SignedRequestInput['method'], key: string, body?: Uint8Array, contentType?: string): Promise<Response> {
  const signed = buildSignedS3Request({
    ...buildBaseConfig(),
    method,
    key,
    ...(body ? { body } : {}),
    ...(contentType ? { contentType } : {}),
  });
  return fetch(signed.url, {
    method,
    headers: signed.headers,
    signal: AbortSignal.timeout(4000),
    ...(body ? { body: Buffer.from(body) } : {}),
  });
}

async function putObjectWithFallback(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  try {
    let res = await sendS3('PUT', key, bytes, contentType);
    if (res.status === 404) {
      const head = await sendS3('HEAD', '');
      if (head.status === 404) await sendS3('PUT', '');
      res = await sendS3('PUT', key, bytes, contentType);
    }
    if (!res.ok) throw new Error(`S3 PUT failed with status ${res.status}`);
  } catch (err: unknown) {
    handleRepositoryFallback(logger, 'storage.putObject', err);
    memoryObjects.set(key, new Uint8Array(bytes));
  }
}

async function hasObjectWithFallback(key: string): Promise<boolean> {
  try {
    const res = await sendS3('HEAD', key);
    if (res.ok) return true;
    if (res.status === 404) return false;
    throw new Error(`S3 HEAD failed with status ${res.status}`);
  } catch (err: unknown) {
    handleRepositoryFallback(logger, 'storage.hasObject', err);
    return memoryObjects.has(key);
  }
}

async function getObjectWithFallback(key: string): Promise<Uint8Array | null> {
  try {
    const res = await sendS3('GET', key);
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
    if (res.status === 404) return null;
    throw new Error(`S3 GET failed with status ${res.status}`);
  } catch (err: unknown) {
    handleRepositoryFallback(logger, 'storage.getObject', err);
    const mem = memoryObjects.get(key);
    return mem ? new Uint8Array(mem) : null;
  }
}

async function deleteObjectWithFallback(key: string): Promise<void> {
  try {
    const res = await sendS3('DELETE', key);
    if (!res.ok && res.status !== 404) throw new Error(`S3 DELETE failed with status ${res.status}`);
  } catch (err: unknown) {
    handleRepositoryFallback(logger, 'storage.deleteObject', err);
  } finally {
    memoryObjects.delete(key);
  }
}

export function createCatalogStorage(): CatalogStorage {
  return {
    putObject: putObjectWithFallback,
    hasObject: hasObjectWithFallback,
    getObject: getObjectWithFallback,
    deleteObject: deleteObjectWithFallback,
  };
}
