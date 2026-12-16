import { describe, expect, it } from 'vitest';
import { getOtpSettings } from '../../modules/admin/index';
import { normalizePhone } from '../../modules/auth/index';
import { BOOKMARKS_MODULE_READY } from '../../modules/bookmarks/index';
import { checkQuota, computeFileHash, CATALOGS_MODULE_READY, uploadCatalog } from '../../modules/catalogs/index';
import { EXTRACT_MODULE_READY } from '../../modules/extract/index';
import { PARTS_MODULE_READY } from '../../modules/parts/index';
import { SEARCH_MODULE_READY } from '../../modules/search/index';
import { SUPPLIERS_MODULE_READY } from '../../modules/suppliers/index';
import { SUPPORT_MODULE_READY } from '../../modules/support/index';
import { createUser } from '../../modules/users/index';

describe('modular monolith 10-module structure', () => {
  it('exposes public entrypoints for all 8 core and 2 supporting modules', () => {
    expect(typeof normalizePhone).toBe('function');
    expect(typeof createUser).toBe('function');
    expect(typeof getOtpSettings).toBe('function');
    expect(CATALOGS_MODULE_READY).toBe(true);
    expect(typeof uploadCatalog).toBe('function');
    expect(typeof checkQuota).toBe('function');
    expect(typeof computeFileHash).toBe('function');
    expect(PARTS_MODULE_READY).toBe(false);
    expect(SUPPLIERS_MODULE_READY).toBe(false);
    expect(BOOKMARKS_MODULE_READY).toBe(false);
    expect(SUPPORT_MODULE_READY).toBe(false);
    expect(EXTRACT_MODULE_READY).toBe(false);
    expect(SEARCH_MODULE_READY).toBe(false);
  });
});
