import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CatalogRepository,
  claimAndProcessPendingCatalogTask,
  listMyCatalogs,
  uploadCatalog,
  type CatalogStorage,
} from '../../modules/catalogs/index';
import { searchParts } from '../../modules/parts/index';

vi.mock('../../modules/users/index', () => ({
  getQuotaOverrides: vi.fn(async () => ({ monthlyQuotaOverride: null, activeQuotaOverride: null })),
  getUserAccessById: vi.fn(async () => null),
  getUserAccessByPhone: vi.fn(async () => null),
  createUser: vi.fn(),
  countUsers: vi.fn(async () => 0),
}));

function makeMemoryStorage(): CatalogStorage {
  const objects = new Map<string, Uint8Array>();
  return {
    async putObject(key, bytes) {
      objects.set(key, new Uint8Array(bytes));
    },
    async hasObject(key) {
      return objects.has(key);
    },
    async getObject(key) {
      return objects.get(key) ?? null;
    },
    async deleteObject(key) {
      objects.delete(key);
    },
  };
}

describe('P0 live pipeline unified with V2 extraction engine', () => {
  beforeEach(() => {
    globalThis.__wafarCatalogs?.clear();
    globalThis.__wafarProcessingTasks?.clear();
    globalThis.__wafarParts?.clear();
    globalThis.__wafarSuppliers?.clear();
    globalThis.__wafarSearchIndexedCatalogs?.clear();
  });

  it('extracts OEM codes and Libyan car models on live upload of sample 05_1285e62f.pdf', async () => {
    const filePath = path.join(process.cwd(), 'public', 'assets', 'aistudio', '05_1285e62f.pdf');
    const bytes = new Uint8Array(fs.readFileSync(filePath));
    const repo = new CatalogRepository();
    const storage = makeMemoryStorage();

    const upload = await uploadCatalog(
      {
        userId: 'u-p0',
        filename: '05_1285e62f.pdf',
        mimeType: 'application/pdf',
        bytes,
      },
      { repo, storage },
    );
    expect(upload.ok).toBe(true);
    if (!upload.ok) return;
    expect(upload.catalog.status).toBe('uploaded');
    expect(await claimAndProcessPendingCatalogTask(repo, storage, { headerMetadataOcrRunner: async () => null })).toBe(true);
    const completed = (await listMyCatalogs('u-p0', repo)).items.find((c) => c.id === upload.catalog.id);
    expect(completed?.status).toBe('completed');
    expect(completed?.partsCount).toBe(4044);

    const partsMap = globalThis.__wafarParts;
    expect(partsMap?.size).toBe(4044);

    let withOem = 0;
    let withModel = 0;
    for (const part of partsMap?.values() ?? []) {
      if (part.originalNumber.trim().length > 0) withOem += 1;
      if (part.carModel && part.carModel.trim().length > 0) withModel += 1;
    }
    expect(withOem).toBeGreaterThanOrEqual(3100);
    expect(withModel).toBeGreaterThanOrEqual(3900);

    const oemSearch = await searchParts(
      { q: '4Y100-93860', supplier: [], sort: 'createdAt', dir: 'desc', page: 1, pageSize: 20 },
      'merchant',
    );
    expect(oemSearch.items.length).toBeGreaterThan(0);
    expect(oemSearch.items[0]?.originalNumber).toBe('93860-4Y100');
  }, 30_000);
});
