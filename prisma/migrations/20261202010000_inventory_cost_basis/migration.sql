CREATE TABLE "InventoryCostBasis" (
  "id" SERIAL NOT NULL,
  "itemId" INTEGER NOT NULL,
  "lastMovementId" INTEGER,
  "balance" DECIMAL(16,3) NOT NULL,
  "unitCost" DECIMAL(24,8) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InventoryCostBasis_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InventoryCostBasis_positive_check" CHECK ("balance">0 AND "unitCost">0),
  CONSTRAINT "InventoryCostBasis_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "InventoryCostBasis_itemId_id_idx" ON "InventoryCostBasis"("itemId","id");
