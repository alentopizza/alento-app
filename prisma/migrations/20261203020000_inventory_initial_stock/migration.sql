ALTER TABLE "InventoryMovement" ADD COLUMN "initialUnitCost" DECIMAL(18,8);
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_initial_cost_check" CHECK (("kind" = 'INITIAL' AND "initialUnitCost" IS NOT NULL AND "initialUnitCost" > 0 AND "quantity" > 0) OR ("kind" <> 'INITIAL' AND "initialUnitCost" IS NULL));
