import { createRequire } from 'node:module';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

describe('automated quality guards fail on intentional violations', () => {
  it('ESLint rejects explicit any, console.log, direct process.env, and TODO comments', async () => {
    const eslint = new ESLint({ cwd: process.cwd() });
    const badCode = [
      'export function bad(x: any): string {',
      '  // TODO remove',
      '  console.log(process.env.SECRET);',
      '  return String(x);',
      '}',
    ].join('\n');

    const results = await eslint.lintText(badCode, { filePath: 'shared/errors.ts' });
    const ruleIds = new Set(results.flatMap((r) => r.messages.map((m) => m.ruleId)));

    expect(ruleIds.has('@typescript-eslint/no-explicit-any')).toBe(true);
    expect(ruleIds.has('no-console')).toBe(true);
    expect(ruleIds.has('no-restricted-properties')).toBe(true);
    expect(ruleIds.has('no-warning-comments')).toBe(true);
  });

  it('ESLint rejects oversized functions (>40 lines)', async () => {
    const eslint = new ESLint({ cwd: process.cwd() });
    const bodyLines = Array.from({ length: 45 }, (_, i) => `  const v${i} = ${i};`).join('\n');
    const longFn = `export function tooLong(): number {\n${bodyLines}\n  return v0;\n}\n`;
    const results = await eslint.lintText(longFn, { filePath: 'shared/errors.ts' });
    const ruleIds = new Set(results.flatMap((r) => r.messages.map((m) => m.ruleId)));
    expect(ruleIds.has('max-lines-per-function')).toBe(true);
  });

  it('dependency-cruiser config defines forbidden rules for cycles and layer breaches', () => {
    const config = require('../../.dependency-cruiser.cjs') as {
      forbidden: Array<{ name: string; severity: string }>;
    };
    const ruleNames = new Set(config.forbidden.map((r) => r.name));
    expect(ruleNames.has('no-circular')).toBe(true);
    expect(ruleNames.has('ui-cannot-import-server-layers')).toBe(true);
    expect(ruleNames.has('cross-module-must-use-public-index')).toBe(true);
    expect(ruleNames.has('users-cannot-import-auth')).toBe(true);
  });
});
