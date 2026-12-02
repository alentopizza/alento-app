CREATE TABLE "InventoryProductionRecipe" (
  "kind" TEXT NOT NULL PRIMARY KEY,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "config" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "InventoryProductionBatch" (
  "id" SERIAL NOT NULL PRIMARY KEY,
  "requestKey" TEXT NOT NULL UNIQUE,
  "requestHash" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "recipeRevision" INTEGER NOT NULL,
  "doughPreparationId" INTEGER UNIQUE,
  "snapshot" JSONB NOT NULL,
  "totalCost" DECIMAL(24,2),
  "actorId" INTEGER NOT NULL,
  "actorName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InventoryProductionBatch_doughPreparationId_fkey" FOREIGN KEY ("doughPreparationId") REFERENCES "DoughPreparation"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "InventoryProductionBatch_kind_id_idx" ON "InventoryProductionBatch"("kind","id");
ALTER TABLE "InventoryMovement" ADD COLUMN "productionBatchId" INTEGER, ADD COLUMN "productionCost" DECIMAL(24,2);
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "InventoryProductionBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "InventoryMovement_productionBatchId_idx" ON "InventoryMovement"("productionBatchId");

ALTER TABLE "InventoryMovement" ADD COLUMN "productionRestoreCost" DECIMAL(38,12);
ALTER TABLE "InventoryProductionBatch" ADD COLUMN "reversedAt" TIMESTAMP(3), ADD COLUMN "reversedById" INTEGER, ADD COLUMN "reversalReason" TEXT;

ALTER TABLE "DoughPreparation" ADD COLUMN "inputMode" TEXT NOT NULL DEFAULT 'COUNTS';
