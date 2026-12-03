-- DropIndex
DROP INDEX "purchases_platform_transaction_id_key";

-- CreateIndex
CREATE UNIQUE INDEX "purchases_platform_transaction_id_user_id_key" ON "purchases"("platform", "transaction_id", "user_id");

