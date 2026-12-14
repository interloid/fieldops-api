-- AlterTable
ALTER TABLE "roles"
ADD COLUMN "show_for_customer" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "show_for_operator" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "platform_admin_only" BOOLEAN NOT NULL DEFAULT true;
