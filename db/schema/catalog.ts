import {
  bigint,
  boolean,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export const catalogStatusEnum = pgEnum('catalog_status', [
  'uploaded',
  'processing',
  'completed',
  'failed',
]);

export const taskStatusEnum = pgEnum('task_status', [
  'pending',
  'running',
  'succeeded',
  'failed',
]);

export const suppliers = pgTable('suppliers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  mergedIntoId: uuid('merged_into_id'),
  headerFingerprints: text('header_fingerprints').array(),
  phones: text('phones').array(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const catalogs = pgTable('catalogs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  supplierId: uuid('supplier_id').references(() => suppliers.id, { onDelete: 'set null' }),
  status: catalogStatusEnum('status').notNull().default('uploaded'),
  fileHash: text('file_hash').notNull(),
  storedBytes: text('stored_bytes').notNull(),
  originalFilename: text('original_filename').notNull(),
  fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }).notNull(),
  fileType: text('file_type').notNull(),
  issuedAt: timestamp('issued_at', { withTimezone: true }),
  firstPageMetadataIncomplete: boolean('first_page_metadata_incomplete').notNull().default(false),
  headerFingerprint: text('header_fingerprint'),
  headerPhones: text('header_phones').array(),
  supplierSource: text('supplier_source'),
  issuedAtSource: text('issued_at_source'),
  supplierWarning: text('supplier_warning'),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
  processingError: text('processing_error'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const processingTasks = pgTable('processing_tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  catalogId: uuid('catalog_id')
    .notNull()
    .references(() => catalogs.id, { onDelete: 'cascade' }),
  status: taskStatusEnum('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const parts = pgTable('parts', {
  id: uuid('id').defaultRandom().primaryKey(),
  catalogId: uuid('catalog_id')
    .notNull()
    .references(() => catalogs.id, { onDelete: 'cascade' }),
  supplierId: uuid('supplier_id').references(() => suppliers.id, { onDelete: 'set null' }),
  itemNumber: text('item_number').notNull(),
  itemName: text('item_name').notNull(),
  carModel: text('car_model'),
  originalNumber: text('original_number').notNull(),
  type: text('type').notNull(),
  pricePrimary: numeric('price_primary', { precision: 12, scale: 3 }),
  priceSecondaryAmount: numeric('price_secondary_amount', { precision: 12, scale: 3 }),
  priceSecondaryLabel: text('price_secondary_label'),
  family: text('family').notNull(),
  familyPage: integer('family_page'),
  rowNumber: integer('row_number'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
