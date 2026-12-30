-- 1. Tambahkan kolom baru dengan nilai default sementara
ALTER TABLE "materials"
ADD COLUMN IF NOT EXISTS "conversion_qty" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS "production_unit" TEXT NOT NULL DEFAULT 'Pcs',
ADD COLUMN IF NOT EXISTS "purchase_unit" TEXT NOT NULL DEFAULT 'Pcs';

-- 2. Salin data dari kolom lama "unit" (jika kolom "unit" masih ada)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'materials' AND column_name = 'unit'
  ) THEN
    UPDATE "materials"
    SET "purchase_unit" = "unit",
        "production_unit" = "unit";

    ALTER TABLE "materials" DROP COLUMN "unit";
  END IF;
END $$;