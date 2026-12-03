BEGIN;
ALTER TABLE "InventoryMovement" ADD COLUMN "voidedAt" TIMESTAMP(3), ADD COLUMN "reversalOfId" INTEGER;
CREATE UNIQUE INDEX "InventoryMovement_reversalOfId_key" ON "InventoryMovement"("reversalOfId");
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "InventoryMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_manual_reversal_check" CHECK (
 ("kind" = 'MANUAL_REVERSAL' AND "reversalOfId" IS NOT NULL AND "voidedAt" IS NULL AND "orderId" IS NULL AND "productionBatchId" IS NULL)
 OR ("kind" <> 'MANUAL_REVERSAL' AND "reversalOfId" IS NULL)
);
COMMIT;
