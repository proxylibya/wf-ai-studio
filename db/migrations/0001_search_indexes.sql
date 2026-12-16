CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parts_fts_arabic_idx ON parts
USING gin (
  to_tsvector(
    'arabic',
    coalesce(item_name, '') || ' ' ||
    coalesce(item_number, '') || ' ' ||
    coalesce(original_number, '') || ' ' ||
    coalesce(car_model, '') || ' ' ||
    coalesce(type, '')
  )
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parts_original_number_trgm_idx ON parts USING gin (original_number gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parts_item_number_trgm_idx ON parts USING gin (item_number gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parts_item_name_trgm_idx ON parts USING gin (item_name gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parts_catalog_id_idx ON parts (catalog_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parts_supplier_id_idx ON parts (supplier_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS catalogs_file_hash_active_idx ON catalogs (file_hash) WHERE deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS processing_tasks_pending_idx ON processing_tasks (status, created_at) WHERE status = 'pending';