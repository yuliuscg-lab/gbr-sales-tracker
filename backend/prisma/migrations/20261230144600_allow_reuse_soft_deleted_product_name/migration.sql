-- Drop global unique index on product name so soft-deleted names can be reused
DROP INDEX IF EXISTS "products_name_key";

-- Enforce case-insensitive unique product name only for active (non-deleted) products
CREATE UNIQUE INDEX IF NOT EXISTS "products_name_active_unique"
ON "products" (LOWER("name"))
WHERE "deleted_at" IS NULL;
