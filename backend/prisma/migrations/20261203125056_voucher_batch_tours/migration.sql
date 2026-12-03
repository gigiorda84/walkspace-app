-- CreateTable
CREATE TABLE "_VoucherBatchTours" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_VoucherBatchTours_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_VoucherBatchTours_B_index" ON "_VoucherBatchTours"("B");

-- AddForeignKey
ALTER TABLE "_VoucherBatchTours" ADD CONSTRAINT "_VoucherBatchTours_A_fkey" FOREIGN KEY ("A") REFERENCES "tours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_VoucherBatchTours" ADD CONSTRAINT "_VoucherBatchTours_B_fkey" FOREIGN KEY ("B") REFERENCES "voucher_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing batches keep unlocking their single tour
INSERT INTO "_VoucherBatchTours" ("A", "B")
SELECT "tour_id", "id" FROM "voucher_batches" WHERE "tour_id" IS NOT NULL;
