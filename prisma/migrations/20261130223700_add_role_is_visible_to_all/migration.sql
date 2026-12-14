-- AlterTable
ALTER TABLE "role_permission_matrices"
ADD COLUMN "is_visible_to_all" BOOLEAN NOT NULL DEFAULT false;
