export { validateUploadFile, type CatalogFileType, type UploadValidationInput, type UploadValidationResult } from './domain/file-validator';
export { computeFileHash } from './domain/hash';
export {
  computeQuotaSummary,
  evaluateQuotaDecision,
  formatFileSize,
  formatTripoliDate,
  resolveLibyaMonthRange,
  type QuotaSummary,
} from './domain/quota';
export {
  CatalogRepository,
  type CatalogRecord,
  type CreateCatalogInput,
  type ProcessingTaskRecord,
} from './repository/catalog-repository';
export { createCatalogStorage, type CatalogStorage } from './repository/storage-repository';
export {
  checkQuota,
  claimAndProcessPendingCatalogTask,
  countCatalogs,
  getUserQuotaSummary,
  listMyCatalogs,
  listPublicCatalogs,
  retryMyCatalog,
  softDeleteMyCatalog,
  uploadCatalog,
  type CatalogActionResult,
  type CatalogServiceDeps,
  type DuplicateCatalogInfo,
  type UploadCatalogInput,
  type UploadCatalogResult,
} from './service/catalog-service';
export {
  runCatalogExtractionPipeline,
  type ExtractionRunnerOptions,
} from './service/extraction-pipeline';
export {
  adminDeleteCatalog,
  adminListCatalogs,
  adminReprocessCatalog,
  adminUpdateCatalogMetadata,
  ensureManualCatalog,
  listCompletedCatalogOptions,
  type ReprocessCatalogOutcome,
} from './service/catalog-admin-service';
export { computeRetentionCutoff, isCatalogExpired } from './domain/retention';
export { CatalogRetentionRepository } from './repository/retention-repository';
export {
  purgeExpiredCatalogs,
  type PurgeExpiredCatalogsInput,
  type PurgeExpiredCatalogsResult,
} from './service/retention-service';

export {
  getInProcessQueueActiveWorkers,
  kickCatalogQueue,
} from './service/queue-runner';

export const CATALOGS_MODULE_READY = true;
