import { z } from 'zod';
import { getEnv } from '../../../shared/env';
import { createLogger } from '../../../shared/logger';
import type { ExtractedCatalogData, RawExtractedPage } from '../domain/types';

const logger = createLogger('extract-python-client');

const PythonPageSchema = z.object({
  pageNumber: z.number().int().positive(),
  lines: z.array(z.string()),
  footerLines: z.array(z.string()).optional(),
  rows: z.array(z.array(z.string())),
  usedOcr: z.boolean().default(false),
  hasHeaderImage: z.boolean().optional(),
  rawRowTexts: z.array(z.string()).optional(),
  mergedCounts: z.array(z.number().int().positive()).optional(),
  sourceRowNumbersList: z.array(z.array(z.number().int().positive())).optional(),
  validRatio: z.number().min(0).max(1).optional(),
});

const PythonExtractResponseSchema = z.object({
  pages: z.array(PythonPageSchema),
  headerSupplierOverride: z.string().nullable().optional(),
  headerIssuedAtOverride: z.string().nullable().optional(),
});

export function isPythonExtractorConfigured(): boolean {
  return getEnv().EXTRACTOR_SERVICE_URL.trim().length > 0;
}

function buildFormData(filename: string, bytes: Uint8Array): FormData {
  const form = new FormData();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/octet-stream' });
  form.append('file', blob, filename);
  return form;
}

function parsePythonPayload(rawJson: unknown): ExtractedCatalogData | null {
  const parsed = PythonExtractResponseSchema.safeParse(rawJson);
  if (!parsed.success) return null;
  const pages: RawExtractedPage[] = parsed.data.pages.map((p) => ({
    pageNumber: p.pageNumber,
    lines: p.lines,
    footerLines: p.footerLines,
    rows: p.rows,
    usedOcr: p.usedOcr,
    hasHeaderImage: p.hasHeaderImage,
    rawRowTexts: p.rawRowTexts,
    mergedCounts: p.mergedCounts,
    sourceRowNumbersList: p.sourceRowNumbersList,
    validRatio: p.validRatio,
  }));
  return {
    pages,
    engineUsed: 'python-pdfplumber-paddleocr',
    headerSupplierOverride: parsed.data.headerSupplierOverride ?? null,
    headerIssuedAtOverride: parsed.data.headerIssuedAtOverride ?? null,
  };
}

export async function tryExtractViaPythonService(
  filename: string,
  bytes: Uint8Array,
): Promise<ExtractedCatalogData | null> {
  const env = getEnv();
  const baseUrl = env.EXTRACTOR_SERVICE_URL.trim().replace(/\/+$/, '');
  if (!baseUrl) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.EXTRACTOR_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/extract`, {
      method: 'POST',
      body: buildFormData(filename, bytes),
      signal: controller.signal,
    });
    if (!response.ok) {
      logger.warn('Python extractor returned non-OK status; falling back to local engine', {
        filename,
        status: response.status,
      });
      return null;
    }
    const parsed = parsePythonPayload(await response.json());
    if (!parsed) {
      logger.warn('Python extractor payload failed validation; falling back to local engine', { filename });
    }
    return parsed;
  } catch (err: unknown) {
    logger.warn('Python extractor request failed; falling back to local engine', {
      filename,
      reason: err instanceof Error ? err.message : String(err),
    });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
