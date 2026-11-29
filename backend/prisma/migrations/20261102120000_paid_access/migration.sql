-- AlterTable
ALTER TABLE "users" ADD COLUMN "device_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_device_id_key" ON "users"("device_id");

-- AlterTable
ALTER TABLE "user_tour_access" ADD COLUMN "expires_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "vouchers" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
