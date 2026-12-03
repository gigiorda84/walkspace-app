-- CreateTable
CREATE TABLE "store_products" (
    "id" TEXT NOT NULL,
    "for_owners_of_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "transaction_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_StoreProductTours" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_StoreProductTours_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "purchases_platform_transaction_id_key" ON "purchases"("platform", "transaction_id");

-- CreateIndex
CREATE INDEX "_StoreProductTours_B_index" ON "_StoreProductTours"("B");

-- AddForeignKey
ALTER TABLE "store_products" ADD CONSTRAINT "store_products_for_owners_of_id_fkey" FOREIGN KEY ("for_owners_of_id") REFERENCES "tours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_StoreProductTours" ADD CONSTRAINT "_StoreProductTours_A_fkey" FOREIGN KEY ("A") REFERENCES "store_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_StoreProductTours" ADD CONSTRAINT "_StoreProductTours_B_fkey" FOREIGN KEY ("B") REFERENCES "tours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Products on sale (3 Dec 2026): one tour 4,99 €, both 7,99 €, the second tour 3 € for who owns the other.
-- Linked to the production tours by slug; where those tours don't exist the products unlock nothing.
INSERT INTO "store_products" ("id", "for_owners_of_id") VALUES
  ('tour_presenti_mai_assenti', NULL),
  ('tour_unseen', NULL),
  ('pacchetto_due_tour', NULL),
  ('secondo_tour_presenti_mai_assenti', (SELECT "id" FROM "tours" WHERE "slug" = 'UNSEEN')),
  ('secondo_tour_unseen', (SELECT "id" FROM "tours" WHERE "slug" = 'PRESENTI MAI ASSENTI'));

INSERT INTO "_StoreProductTours" ("A", "B")
SELECT p."product", t."id"
FROM (VALUES
  ('tour_presenti_mai_assenti', 'PRESENTI MAI ASSENTI'),
  ('tour_unseen', 'UNSEEN'),
  ('pacchetto_due_tour', 'PRESENTI MAI ASSENTI'),
  ('pacchetto_due_tour', 'UNSEEN'),
  ('secondo_tour_presenti_mai_assenti', 'PRESENTI MAI ASSENTI'),
  ('secondo_tour_unseen', 'UNSEEN')
) AS p("product", "slug")
JOIN "tours" t ON t."slug" = p."slug";
