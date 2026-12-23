import crypto from 'node:crypto';
import type { CatalogStatus, MetadataSource, TaskStatus } from '../../../shared/constants';
import type { CatalogFileType } from '../domain/file-validator';

export const MANUAL_CATALOG_HASH = 'manual-admin-catalog';

export interface CatalogRecord {
  id: string;
  userId: string;
  supplierId: string | null;
  supplierName: string | null;
  partsCount: number;
  status: CatalogStatus;
  fileHash: string;
  storedBytes: string;
  originalFilename: string;
  fileSizeBytes: number;
  fileType: CatalogFileType;
  issuedAt: Date | null;
  firstPageMetadataIncomplete: boolean;
  headerFingerprint: string | null;
  headerPhones: string[];
  supplierSource: MetadataSource | null;
  issuedAtSource: MetadataSource | null;
  supplierWarning: string | null;
  uploadedAt: Date;
  processingError: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StageOneMetadataPatch {
  supplierId: string | null;
  supplierName?: string | null;
  issuedAt: Date | null;
  firstPageMetadataIncomplete: boolean;
  headerFingerprint: string | null;
  headerPhones: string[];
  supplierSource: MetadataSource | null;
  issuedAtSource: MetadataSource | null;
  supplierWarning: string | null;
}

export interface ProcessingTaskRecord {
  id: string;
  catalogId: string;
  status: TaskStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCatalogInput {
  userId: string;
  fileHash: string;
  storedBytes: string;
  originalFilename: string;
  fileSizeBytes: number;
  fileType: CatalogFileType;
}

declare global {
  var __wafarCatalogs: Map<string, CatalogRecord> | undefined;
  var __wafarProcessingTasks: Map<string, ProcessingTaskRecord> | undefined;
}

const memoryCatalogs = (globalThis.__wafarCatalogs ??= new Map<string, CatalogRecord>());
const memoryTasks = (globalThis.__wafarProcessingTasks ??= new Map<string, ProcessingTaskRecord>());

export function getMemoryCatalogsMap(): Map<string, CatalogRecord> {
  return memoryCatalogs;
}

export function findMemoryActiveByHash(fileHash: string): CatalogRecord | null {
  for (const row of memoryCatalogs.values()) {
    if (row.fileHash === fileHash && row.deletedAt === null) return row;
  }
  return null;
}

export function countMemoryMonthlyUploads(userId: string, startUtc: Date, endUtc: Date): number {
  let total = 0;
  for (const row of memoryCatalogs.values()) {
    if (row.userId === userId && row.uploadedAt >= startUtc && row.uploadedAt < endUtc) {
      total += 1;
    }
  }
  return total;
}

export function countMemoryActiveCatalogs(userId: string): number {
  let total = 0;
  for (const row of memoryCatalogs.values()) {
    if (row.userId === userId && row.deletedAt === null) total += 1;
  }
  return total;
}

export function countAllMemoryActiveCatalogs(): number {
  let total = 0;
  for (const row of memoryCatalogs.values()) {
    if (row.deletedAt === null && row.status === 'completed' && row.fileHash !== MANUAL_CATALOG_HASH) {
      total += 1;
    }
  }
  return total;
}

export function listCompletedMemoryCatalogs(limit?: number): CatalogRecord[] {
  const rows = [...memoryCatalogs.values()]
    .filter((row) => row.deletedAt === null && row.status === 'completed' && row.fileHash !== MANUAL_CATALOG_HASH)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  return typeof limit === 'number' ? rows.slice(0, limit) : rows;
}

export function insertMemoryCatalogWithTask(input: CreateCatalogInput): { catalog: CatalogRecord; task: ProcessingTaskRecord } {
  const now = new Date();
  const catalog: CatalogRecord = {
    id: crypto.randomUUID(), userId: input.userId, supplierId: null, supplierName: null, partsCount: 0, status: 'uploaded',
    fileHash: input.fileHash, storedBytes: input.storedBytes, originalFilename: input.originalFilename,
    fileSizeBytes: input.fileSizeBytes, fileType: input.fileType, issuedAt: null, firstPageMetadataIncomplete: false,
    headerFingerprint: null, headerPhones: [], supplierSource: null, issuedAtSource: null, supplierWarning: null,
    uploadedAt: now, processingError: null, deletedAt: null, createdAt: now, updatedAt: now,
  };
  const task: ProcessingTaskRecord = { id: crypto.randomUUID(), catalogId: catalog.id, status: 'pending', createdAt: now, updatedAt: now };
  memoryCatalogs.set(catalog.id, catalog);
  memoryTasks.set(task.id, task);
  return { catalog, task };
}

export function listMemoryCatalogsByUser(userId: string): CatalogRecord[] {
  return [...memoryCatalogs.values()]
    .filter((row) => row.userId === userId && row.deletedAt === null)
    .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
}

export function findMemoryCatalogById(id: string): CatalogRecord | null {
  const row = memoryCatalogs.get(id);
  if (!row || row.deletedAt !== null) return null;
  return row;
}

export function findMemoryCatalogForUser(id: string, userId: string): CatalogRecord | null {
  const row = memoryCatalogs.get(id);
  if (!row || row.userId !== userId || row.deletedAt !== null) return null;
  return row;
}

export function softDeleteMemoryCatalog(id: string, userId: string): CatalogRecord | null {
  const row = findMemoryCatalogForUser(id, userId);
  if (!row) return null;
  const now = new Date();
  const updated: CatalogRecord = { ...row, deletedAt: now, updatedAt: now };
  memoryCatalogs.set(id, updated);
  return updated;
}

export function hasMemoryActiveTask(catalogId: string): boolean {
  for (const task of memoryTasks.values()) {
    if (task.catalogId === catalogId && (task.status === 'pending' || task.status === 'running')) {
      return true;
    }
  }
  return false;
}

export function scheduleMemoryRetry(id: string, userId: string): ProcessingTaskRecord | null {
  const row = findMemoryCatalogForUser(id, userId);
  if (!row || row.status !== 'failed' || hasMemoryActiveTask(id)) return null;
  const now = new Date();
  memoryCatalogs.set(id, { ...row, status: 'uploaded', processingError: null, updatedAt: now });
  const task: ProcessingTaskRecord = {
    id: crypto.randomUUID(),
    catalogId: id,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  memoryTasks.set(task.id, task);
  return task;
}

export function claimMemoryPendingTask(): ProcessingTaskRecord | null {
  const pending = [...memoryTasks.values()]
    .filter((t) => t.status === 'pending')
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
  if (!pending) return null;
  const updated: ProcessingTaskRecord = { ...pending, status: 'running', updatedAt: new Date() };
  memoryTasks.set(pending.id, updated);
  return updated;
}

export function markMemoryCatalogProcessing(catalogId: string): void {
  const cat = memoryCatalogs.get(catalogId);
  if (cat && cat.deletedAt === null) {
    memoryCatalogs.set(catalogId, { ...cat, status: 'processing', updatedAt: new Date() });
  }
}

export function saveMemoryStageOneMetadata(catalogId: string, patch: StageOneMetadataPatch): void {
  const cat = memoryCatalogs.get(catalogId);
  if (!cat || cat.deletedAt !== null) return;
  memoryCatalogs.set(catalogId, {
    ...cat,
    supplierId: patch.supplierId,
    supplierName: patch.supplierName !== undefined ? patch.supplierName : cat.supplierName,
    issuedAt: patch.issuedAt,
    firstPageMetadataIncomplete: patch.firstPageMetadataIncomplete,
    headerFingerprint: patch.headerFingerprint,
    headerPhones: patch.headerPhones,
    supplierSource: patch.supplierSource,
    issuedAtSource: patch.issuedAtSource,
    supplierWarning: patch.supplierWarning,
    updatedAt: new Date(),
  });
}

export function completeMemoryExtractionTask(
  taskId: string,
  catalogId: string,
  meta: {
    supplierId: string | null;
    issuedAt: Date | null;
    firstPageMetadataIncomplete: boolean;
    headerFingerprint?: string | null;
    headerPhones?: string[];
    supplierSource?: MetadataSource | null;
    issuedAtSource?: MetadataSource | null;
    supplierWarning?: string | null;
  },
): void {
  const now = new Date();
  const task = memoryTasks.get(taskId);
  if (task) memoryTasks.set(taskId, { ...task, status: 'succeeded', updatedAt: now });
  const cat = memoryCatalogs.get(catalogId);
  if (cat && cat.deletedAt === null) {
    memoryCatalogs.set(catalogId, {
      ...cat,
      status: 'completed',
      supplierId: meta.supplierId,
      issuedAt: meta.issuedAt,
      firstPageMetadataIncomplete: meta.firstPageMetadataIncomplete,
      headerFingerprint: meta.headerFingerprint !== undefined ? meta.headerFingerprint : cat.headerFingerprint,
      headerPhones: meta.headerPhones ?? cat.headerPhones,
      supplierSource: meta.supplierSource !== undefined ? meta.supplierSource : cat.supplierSource,
      issuedAtSource: meta.issuedAtSource !== undefined ? meta.issuedAtSource : cat.issuedAtSource,
      supplierWarning: meta.supplierWarning !== undefined ? meta.supplierWarning : cat.supplierWarning,
      processingError: null,
      updatedAt: now,
    });
  }
}

export function failMemoryTask(
  taskId: string,
  catalogId: string,
  errorMessage: string,
  firstPageMetadataIncomplete?: boolean,
): void {
  const now = new Date();
  const task = memoryTasks.get(taskId);
  if (task) memoryTasks.set(taskId, { ...task, status: 'failed', updatedAt: now });
  const cat = memoryCatalogs.get(catalogId);
  if (cat && cat.deletedAt === null) {
    memoryCatalogs.set(catalogId, {
      ...cat,
      status: 'failed',
      processingError: errorMessage,
      firstPageMetadataIncomplete: firstPageMetadataIncomplete ?? cat.firstPageMetadataIncomplete,
      updatedAt: now,
    });
  }
}

export function softDeleteExpiredMemoryCatalogs(cutoff: Date, now: Date = new Date()): CatalogRecord[] {
  const expiredIds = new Set<string>();
  const deleted: CatalogRecord[] = [];
  for (const [id, row] of memoryCatalogs.entries()) {
    if (row.deletedAt === null && row.fileHash !== MANUAL_CATALOG_HASH && row.uploadedAt.getTime() < cutoff.getTime()) {
      const updated: CatalogRecord = { ...row, deletedAt: now, updatedAt: now };
      memoryCatalogs.set(id, updated);
      expiredIds.add(id);
      deleted.push(updated);
    }
  }
  if (expiredIds.size > 0) {
    for (const [taskId, task] of memoryTasks.entries()) {
      if (expiredIds.has(task.catalogId) && (task.status === 'pending' || task.status === 'running')) {
        memoryTasks.set(taskId, { ...task, status: 'failed', updatedAt: now });
      }
    }
  }
  return deleted;
}
