-- CreateTable
CREATE TABLE "product_recipes" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_recipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_price_alerts" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "old_cost_price" INTEGER NOT NULL,
    "new_cost_price" INTEGER NOT NULL,
    "trigger_materials" TEXT NOT NULL,
    "is_dismissed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cost_price_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_recipes_product_id_idx" ON "product_recipes"("product_id");

-- CreateIndex
CREATE INDEX "product_recipes_material_id_idx" ON "product_recipes"("material_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_recipes_product_id_material_id_key" ON "product_recipes"("product_id", "material_id");

-- CreateIndex
CREATE UNIQUE INDEX "cost_price_alerts_productId_key" ON "cost_price_alerts"("productId");

-- CreateIndex
CREATE INDEX "cost_price_alerts_productId_idx" ON "cost_price_alerts"("productId");

-- AddForeignKey
ALTER TABLE "product_recipes" ADD CONSTRAINT "product_recipes_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_recipes" ADD CONSTRAINT "product_recipes_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_price_alerts" ADD CONSTRAINT "cost_price_alerts_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
