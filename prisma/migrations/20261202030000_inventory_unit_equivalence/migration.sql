ALTER TABLE "InventoryItem" ADD COLUMN "gramsPerLiter" DECIMAL(12,3);
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_gramsPerLiter_check" CHECK ("gramsPerLiter" IS NULL OR ("gramsPerLiter" > 0 AND "unit" IN ('g','ml')));
