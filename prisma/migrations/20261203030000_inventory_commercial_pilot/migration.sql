ALTER TABLE "InventoryItem" ADD COLUMN "autoCommercial" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "InventoryOrderTracking" ADD COLUMN "commercialMapping" JSONB, ADD COLUMN "commercialApplied" JSONB;
