import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function readSpec(name: string): string {
  return fs.readFileSync(path.join(process.cwd(), 'data-wafar-clone', 'specs', name), 'utf8');
}

describe('module service contracts and auth/users identity boundary (D-064 / D-065)', () => {
  it('assigns every cross-module service to exactly one valid owning module', () => {
    const glossary = readSpec('02-glossary.md');
    const svcBlock =
      (glossary.split('## الخدمات المسماة')[1] ?? '').split('## مكوّنات الواجهة')[0] ?? '';
    const seen = new Map<string, string>();
    const validOwners = new Set([
      'auth',
      'users',
      'catalogs',
      'parts',
      'suppliers',
      'bookmarks',
      'support',
      'admin',
      'extract',
      'search',
      'shared',
    ]);

    for (const line of svcBlock.split('\n')) {
      const m = /^\|\s*([^|]+)\s*\|\s*([a-z]+)(?:\s*\([^)]+\))?\s*\|/.exec(line.trim());
      if (!m || !m[1] || !m[2]) continue;
      const owner = m[2];
      expect(validOwners.has(owner)).toBe(true);
      for (const nameMatch of m[1].matchAll(/`([^`]+)`/g)) {
        const fnName = nameMatch[1];
        if (!fnName) continue;
        expect(seen.has(fnName)).toBe(false);
        seen.set(fnName, owner);
      }
    }

    expect(seen.get('createUser')).toBe('users');
    expect(seen.get('createCredential')).toBe('auth');
    expect(seen.get('normalizePrice')).toBe('parts');
    expect(seen.get('normalizeSupplierName')).toBe('suppliers');
    expect(seen.get('checkQuota')).toBe('catalogs');
    expect(seen.get('logAdminAction')).toBe('admin');
  });

  it('enforces auth vs users identity split with zero credential duplication', () => {
    const entities = readSpec('03-entities.md');
    const userSection =
      (entities.split('## User (users)')[1] ?? '').split('## Credential (auth)')[0] ?? '';
    const credSection =
      (entities.split('## Credential (auth)')[1] ?? '').split('## Supplier')[0] ?? '';

    for (const credField of [
      'passwordHash',
      'failedAttempts',
      'lockedUntil',
      'mustChangePassword',
      'phoneVerifiedAt',
    ]) {
      expect(userSection).not.toContain(credField);
      expect(credSection).toContain(credField);
    }

    const depCruisePath = path.join(process.cwd(), '.dependency-cruiser.cjs');
    const depCruiseText = fs.readFileSync(depCruisePath, 'utf8');
    expect(depCruiseText).toContain('users-cannot-import-auth');
    expect(depCruiseText).toContain('cross-module-must-use-public-index');
  });
});
