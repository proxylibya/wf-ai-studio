import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  getInProcessQueueActiveWorkers,
  kickCatalogQueue,
  listMyCatalogs,
  uploadCatalog,
} from '../../modules/catalogs/index';
import { extractParts } from '../../modules/extract/index';
import { enableMemoryFallbackDefaultForTests } from '../../shared/env';

function resetMemoryStores() {
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarProcessingTasks?.clear();
  globalThis.__wafarObjectStorage?.clear();
  globalThis.__wafarParts?.clear();
  globalThis.__wafarSuppliers?.clear();
  globalThis.__wafarUsersById?.clear();
  globalThis.__wafarUsersByPhone?.clear();
  globalThis.__wafarInProcessQueueState = { activeWorkers: 0, recheckRequested: false };
}

async function waitForAllSettled(userId: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { items } = await listMyCatalogs(userId);
    const allTerminal =
      items.length > 0 &&
      items.every((c) => c.status === 'completed' || c.status === 'failed');
    if (allTerminal && getInProcessQueueActiveWorkers() === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error('Timed out waiting for in-process catalog queue to drain');
}

describe('in-process catalog queue runner', () => {
  beforeEach(() => {
    enableMemoryFallbackDefaultForTests();
    resetMemoryStores();
  });

  it('drains queued valid and failing catalogs without getting stuck on uploaded', async () => {
    const goodBytes = new Uint8Array(
      fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/golden/catalog-sample.xlsx')),
    );
    const badBytes = new Uint8Array(
      fs.readFileSync(
        path.join(process.cwd(), 'public/assets/aistudio/____________________________________25_06_2026_791eaed3.pdf'),
      ),
    );
    const badUpload = await uploadCatalog({ userId: 'u-queue', filename: 'andalus-large.pdf', mimeType: 'application/pdf', bytes: badBytes });
    const goodUpload = await uploadCatalog({ userId: 'u-queue', filename: 'catalog-sample.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: goodBytes });
    expect(badUpload.ok && goodUpload.ok).toBe(true);
    kickCatalogQueue();
    kickCatalogQueue();
    await waitForAllSettled('u-queue');
    const { items } = await listMyCatalogs('u-queue');
    const bad = items.find((c) => c.originalFilename === 'andalus-large.pdf');
    const good = items.find((c) => c.originalFilename === 'catalog-sample.xlsx');
    expect(bad?.status).toBe('failed');
    expect(bad?.processingError).toContain('144');
    expect(good?.status).toBe('completed');
    expect(good?.partsCount).toBe(2);
    expect(getInProcessQueueActiveWorkers()).toBe(0);
  });
});

describe('OCR batch cancellation', () => {
  it('stops sibling OCR workers after the first fatal error', async () => {
    const scannedBytes = new Uint8Array(
      fs.readFileSync(
        path.join(process.cwd(), 'public/assets/aistudio/_______________________647d9bf7_b13b_45fd_9a79_af81db36c448_88721bc2.pdf'),
      ),
    );
    let calls = 0;
    await expect(
      extractParts({
        fileType: 'PDF',
        filename: 'al-barari.pdf',
        bytes: scannedBytes,
        ocrRunner: async () => {
          calls += 1;
          await new Promise((resolve) => setTimeout(resolve, 15));
          throw new Error('fatal OCR error');
        },
      }),
    ).rejects.toThrow('fatal OCR error');
    expect(calls).toBeLessThanOrEqual(2);
  });
});
