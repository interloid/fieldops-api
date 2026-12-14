-- AlterTable
ALTER TABLE "report_definitions"
ADD COLUMN "format" VARCHAR(20) NOT NULL DEFAULT 'csv',
ALTER COLUMN "schedule" TYPE JSONB USING CASE WHEN "schedule" IS NULL THEN NULL ELSE to_jsonb("schedule") END;

-- CreateTable
CREATE TABLE "report_runs" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "report_id" UUID,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "source" VARCHAR(60) NOT NULL,
    "format" VARCHAR(20) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'completed',
    "row_count" INTEGER NOT NULL DEFAULT 0,
    "file_size_bytes" INTEGER NOT NULL DEFAULT 0,
    "s3_key" VARCHAR(500) NOT NULL,
    "generated_by" VARCHAR(120),
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouse_inventory" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "part_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "min_stock_level" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouse_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_movements" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "part_id" UUID NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" VARCHAR(40) NOT NULL,
    "work_order_id" UUID,
    "performed_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "report_runs_organization_id_idx" ON "report_runs"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "warehouse_inventory_warehouse_id_part_id_key" ON "warehouse_inventory"("warehouse_id", "part_id");

-- CreateIndex
CREATE INDEX "warehouse_inventory_organization_id_idx" ON "warehouse_inventory"("organization_id");

-- CreateIndex
CREATE INDEX "warehouse_inventory_warehouse_id_idx" ON "warehouse_inventory"("warehouse_id");

-- CreateIndex
CREATE INDEX "warehouse_inventory_part_id_idx" ON "warehouse_inventory"("part_id");

-- CreateIndex
CREATE INDEX "inventory_movements_organization_id_idx" ON "inventory_movements"("organization_id");

-- CreateIndex
CREATE INDEX "inventory_movements_warehouse_id_part_id_idx" ON "inventory_movements"("warehouse_id", "part_id");
