import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateSpecsConsistency } from '../../scripts/check-specs-r5.mjs';

describe('R5 spec consistency guard', () => {
  it('passes on the repository specifications', () => {
    const result = validateSpecsConsistency(process.cwd());
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.summary).toEqual({
      routes: 24,
      entities: 13,
      coreModules: 8,
      activeFlows: 12,
    });
  });

  it('fails when an intentional spec drift is introduced', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wafar-r5-drift-'));
    try {
      const targetSpecs = path.join(tmpRoot, 'data-wafar-clone', 'specs');
      fs.cpSync(path.join(process.cwd(), 'data-wafar-clone', 'specs'), targetSpecs, {
        recursive: true,
      });
      const pagesPath = path.join(targetSpecs, '05-pages.md');
      fs.appendFileSync(pagesPath, '\n| 99 | صفحة وهمية | `/rogue-page` | عام | خرق |\n');

      const result = validateSpecsConsistency(tmpRoot);
      expect(result.ok).toBe(false);
      expect(result.errors.some((e: string) => e.includes('Route mismatch'))).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
