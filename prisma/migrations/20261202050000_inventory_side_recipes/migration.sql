BEGIN;
-- Ampliación de recetas por producto; no modifica recetas guardadas.
ALTER TABLE "InventoryPizzaRecipe" DROP CONSTRAINT "InventoryPizzaRecipe_kind_check";
ALTER TABLE "InventoryPizzaRecipe" DROP CONSTRAINT "InventoryPizzaRecipe_target_check";
ALTER TABLE "InventoryPizzaRecipe" ADD CONSTRAINT "InventoryPizzaRecipe_kind_check" CHECK ("kind" IN ('BASE','FLAVOR','MODIFIER','CRUST','SIDE'));
ALTER TABLE "InventoryPizzaRecipe" ADD CONSTRAINT "InventoryPizzaRecipe_target_check" CHECK (
 ("kind" = 'SIDE' AND "sizeId" = 0 AND "targetId" > 0)
 OR ("kind" <> 'SIDE' AND "sizeId" > 0 AND (("kind" = 'BASE' AND "targetId" = 0) OR ("kind" <> 'BASE' AND "targetId" > 0)))
);
COMMIT;
