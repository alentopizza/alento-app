CREATE TABLE "InventoryPizzaRecipe" (
 "key" TEXT NOT NULL PRIMARY KEY,
 "kind" TEXT NOT NULL,
 "sizeId" INTEGER NOT NULL,
 "targetId" INTEGER NOT NULL,
 "revision" INTEGER NOT NULL DEFAULT 1,
 "confirmed" BOOLEAN NOT NULL DEFAULT false,
 "lines" JSONB NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "InventoryPizzaRecipe_kind_check" CHECK ("kind" IN ('BASE','FLAVOR','MODIFIER','CRUST')),
 CONSTRAINT "InventoryPizzaRecipe_target_check" CHECK ("sizeId" > 0 AND (("kind" = 'BASE' AND "targetId" = 0) OR ("kind" <> 'BASE' AND "targetId" > 0)))
);
CREATE INDEX "InventoryPizzaRecipe_kind_sizeId_targetId_idx" ON "InventoryPizzaRecipe"("kind","sizeId","targetId");
