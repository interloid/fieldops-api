-- AlterTable
ALTER TABLE "organizations"
ADD COLUMN "logo_url" VARCHAR(500),
ADD COLUMN "profile" JSONB;

-- AlterTable
ALTER TABLE "users"
ADD COLUMN "job_title" VARCHAR(120),
ADD COLUMN "department" VARCHAR(120),
ADD COLUMN "location" VARCHAR(150),
ADD COLUMN "timezone" VARCHAR(80),
ADD COLUMN "bio" TEXT,
ADD COLUMN "preferences" JSONB;

-- CreateTable
CREATE TABLE "warehouses" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "type" VARCHAR(40) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "region" VARCHAR(100) NOT NULL,
    "manager" VARCHAR(120) NOT NULL,
    "capacity_units" INTEGER NOT NULL,
    "occupied_units" INTEGER NOT NULL,
    "cycle_count_status" VARCHAR(40) NOT NULL,
    "last_counted_at" VARCHAR(40) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "transfer_no" VARCHAR(40) NOT NULL,
    "part_name" VARCHAR(150) NOT NULL,
    "sku" VARCHAR(80) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "from_warehouse" VARCHAR(150) NOT NULL,
    "to_warehouse" VARCHAR(150) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "requested_by" VARCHAR(120) NOT NULL,
    "eta" VARCHAR(40) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_requests" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "request_no" VARCHAR(40) NOT NULL,
    "customer" VARCHAR(150) NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "channel" VARCHAR(40) NOT NULL,
    "priority" VARCHAR(20) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "location" VARCHAR(150) NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_plans" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "plan_no" VARCHAR(40) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "asset_name" VARCHAR(150) NOT NULL,
    "customer" VARCHAR(150) NOT NULL,
    "frequency" VARCHAR(30) NOT NULL,
    "next_due_date" VARCHAR(40) NOT NULL,
    "assigned_tech" VARCHAR(120) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "checklist" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_contracts" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "contract_no" VARCHAR(40) NOT NULL,
    "customer" VARCHAR(150) NOT NULL,
    "tier" VARCHAR(40) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "start_date" VARCHAR(40) NOT NULL,
    "end_date" VARCHAR(40) NOT NULL,
    "annual_value" DOUBLE PRECISION NOT NULL,
    "response_sla_hours" INTEGER NOT NULL,
    "assets_covered" INTEGER NOT NULL,
    "auto_renew" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "quote_no" VARCHAR(40) NOT NULL,
    "customer" VARCHAR(150) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "valid_until" VARCHAR(40) NOT NULL,
    "line_items" JSONB NOT NULL,
    "tax_rate" DOUBLE PRECISION NOT NULL DEFAULT 8.5,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "invoice_no" VARCHAR(40) NOT NULL,
    "customer" VARCHAR(150) NOT NULL,
    "work_order_ref" VARCHAR(60),
    "quote_id" UUID,
    "status" VARCHAR(30) NOT NULL,
    "issued_at" VARCHAR(40) NOT NULL,
    "due_date" VARCHAR(40) NOT NULL,
    "line_items" JSONB NOT NULL,
    "tax_rate" DOUBLE PRECISION NOT NULL DEFAULT 8.5,
    "amount_paid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "payment_no" VARCHAR(40) NOT NULL,
    "invoice_id" UUID,
    "invoice_no" VARCHAR(40) NOT NULL,
    "customer" VARCHAR(150) NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "method" VARCHAR(40) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "paid_at" VARCHAR(40) NOT NULL,
    "reference" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permission_matrices" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "role_name" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "permissions" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_permission_matrices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_connectors" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "key" VARCHAR(60) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "description" TEXT NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "endpoint_url" VARCHAR(300),
    "api_key_masked" VARCHAR(120),
    "sync_frequency" VARCHAR(40),
    "last_sync_at" VARCHAR(40),
    "events_processed" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integration_connectors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_webhooks" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "url" VARCHAR(300) NOT NULL,
    "events" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "last_delivery_at" VARCHAR(40),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integration_webhooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "actor" VARCHAR(120) NOT NULL,
    "actor_role" VARCHAR(60) NOT NULL,
    "action" VARCHAR(60) NOT NULL,
    "entity_type" VARCHAR(60) NOT NULL,
    "entity_ref" VARCHAR(100) NOT NULL,
    "severity" VARCHAR(20) NOT NULL,
    "summary" TEXT NOT NULL,
    "ip_address" VARCHAR(60),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_definitions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "source_key" VARCHAR(60) NOT NULL,
    "columns" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "filters" JSONB,
    "schedule" VARCHAR(60),
    "created_by" VARCHAR(120),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "warehouses_organization_id_idx" ON "warehouses"("organization_id");
CREATE INDEX "stock_transfers_organization_id_idx" ON "stock_transfers"("organization_id");
CREATE INDEX "service_requests_organization_id_idx" ON "service_requests"("organization_id");
CREATE INDEX "maintenance_plans_organization_id_idx" ON "maintenance_plans"("organization_id");
CREATE INDEX "service_contracts_organization_id_idx" ON "service_contracts"("organization_id");
CREATE INDEX "quotes_organization_id_idx" ON "quotes"("organization_id");
CREATE INDEX "invoices_organization_id_idx" ON "invoices"("organization_id");
CREATE INDEX "payments_organization_id_idx" ON "payments"("organization_id");
CREATE INDEX "role_permission_matrices_organization_id_idx" ON "role_permission_matrices"("organization_id");
CREATE INDEX "integration_connectors_organization_id_idx" ON "integration_connectors"("organization_id");
CREATE INDEX "integration_webhooks_organization_id_idx" ON "integration_webhooks"("organization_id");
CREATE INDEX "audit_logs_organization_id_idx" ON "audit_logs"("organization_id");
CREATE INDEX "report_definitions_organization_id_idx" ON "report_definitions"("organization_id");

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maintenance_plans" ADD CONSTRAINT "maintenance_plans_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "service_contracts" ADD CONSTRAINT "service_contracts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permission_matrices" ADD CONSTRAINT "role_permission_matrices_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "integration_connectors" ADD CONSTRAINT "integration_connectors_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "integration_webhooks" ADD CONSTRAINT "integration_webhooks_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "report_definitions" ADD CONSTRAINT "report_definitions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
