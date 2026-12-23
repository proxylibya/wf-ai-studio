ALTER TABLE "parts" DROP CONSTRAINT "parts_supplier_id_suppliers_id_fk";
--> statement-breakpoint
ALTER TABLE "parts" ALTER COLUMN "supplier_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "catalogs" ADD COLUMN "header_fingerprint" text;--> statement-breakpoint
ALTER TABLE "catalogs" ADD COLUMN "header_phones" text[];--> statement-breakpoint
ALTER TABLE "catalogs" ADD COLUMN "supplier_source" text;--> statement-breakpoint
ALTER TABLE "catalogs" ADD COLUMN "issued_at_source" text;--> statement-breakpoint
ALTER TABLE "catalogs" ADD COLUMN "supplier_warning" text;--> statement-breakpoint
ALTER TABLE "suppliers" ADD COLUMN "header_fingerprints" text[];--> statement-breakpoint
ALTER TABLE "suppliers" ADD COLUMN "phones" text[];--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE set null ON UPDATE no action;