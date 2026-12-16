import crypto from 'node:crypto';

export interface S3SignedRequestInput {
  method: 'PUT' | 'GET' | 'HEAD' | 'DELETE';
  endpoint: string;
  region: string;
  bucket: string;
  key: string;
  forcePathStyle: boolean;
  accessKey: string;
  secretKey: string;
  body?: Uint8Array;
  contentType?: string;
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data: Uint8Array | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function encodeS3Key(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function buildS3Url(input: S3SignedRequestInput): URL {
  const base = new URL(input.endpoint);
  const encodedKey = input.key ? `/${encodeS3Key(input.key)}` : '';
  if (input.forcePathStyle) {
    const prefix = base.pathname.replace(/\/+$/, '');
    base.pathname = `${prefix}/${encodeURIComponent(input.bucket)}${encodedKey}`;
  } else {
    base.hostname = `${input.bucket}.${base.hostname}`;
    base.pathname = encodedKey || '/';
  }
  return base;
}

function buildAmzTimestamps(now: Date): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

export function buildSignedS3Request(
  input: S3SignedRequestInput,
  now: Date = new Date(),
): { url: string; headers: Record<string, string> } {
  const url = buildS3Url(input);
  const { amzDate, dateStamp } = buildAmzTimestamps(now);
  const payloadHash = sha256Hex(input.body ?? '');
  const rawHeaders: Record<string, string> = {
    host: url.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    ...(input.contentType ? { 'content-type': input.contentType } : {}),
  };
  const sortedKeys = Object.keys(rawHeaders).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${rawHeaders[k] ?? ''}\n`).join('');
  const signedHeaders = sortedKeys.join(';');
  const canonicalReq = [input.method, url.pathname, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${input.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalReq)].join('\n');
  const signingKey = hmacSha256(
    hmacSha256(hmacSha256(hmacSha256(`AWS4${input.secretKey}`, dateStamp), input.region), 's3'),
    'aws4_request',
  );
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  return {
    url: url.toString(),
    headers: {
      ...rawHeaders,
      Authorization: `AWS4-HMAC-SHA256 Credential=${input.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}
