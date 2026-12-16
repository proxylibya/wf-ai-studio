import crypto from 'node:crypto';

export function computeFileHash(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}
