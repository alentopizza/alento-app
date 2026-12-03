BEGIN;
ALTER TABLE "InventoryMovement" ADD COLUMN "voidedAt" TIMESTAMP(3), ADD COLUMN "reversalOfId" INTEGER;
CREATE UNIQUE INDEX "InventoryMovement_reversalOfId_key" ON "InventoryMovement"("reversalOfId");
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "InventoryMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- Preserve existing constraints and extend any kind check for the new ledger entry.
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT conname, pg_get_expr(conbin,conrelid) AS expr FROM pg_constraint WHERE conrelid='"InventoryMovement"'::regclass AND contype='c' AND pg_get_expr(conbin,conrelid) LIKE '%kind%' AND pg_get_expr(conbin,conrelid) LIKE '%PRODUCTION_REVERSAL%' LOOP
   EXECUTE format('ALTER TABLE "InventoryMovement" DROP CONSTRAINT %I',c.conname);
   EXECUTE format('ALTER TABLE "InventoryMovement" ADD CONSTRAINT %I CHECK ((%s) OR ("kind" = ''MANUAL_REVERSAL'' AND "reversalOfId" IS NOT NULL))',c.conname,c.expr);
 END LOOP;
END $$;
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_manual_reversal_check" CHECK (
 ("kind" = 'MANUAL_REVERSAL' AND "reversalOfId" IS NOT NULL AND "voidedAt" IS NULL AND "orderId" IS NULL AND "productionBatchId" IS NULL)
 OR ("kind" <> 'MANUAL_REVERSAL' AND "reversalOfId" IS NULL)
);
COMMIT;
