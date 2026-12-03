import { describe,it,expect } from "vitest";
import { preferredOption,recipeSection,stockCategory } from "./inventoryPreferences";
describe("preferencias de inventario",()=>{
 it("conserva el borde al cambiar tamaño cuando está disponible",()=>{
  expect(preferredOption([{id:1},{id:2}],"2")?.id).toBe(2);
  expect(preferredOption([{id:3},{id:2}],"2")?.id).toBe(2);
 });
 it("usa opción compatible sin reutilizar una referencia inválida",()=>{
  expect(preferredOption([{id:1},{id:3}],"2")?.id).toBe(1);
  expect(preferredOption([],"2")).toBeUndefined();
  expect(preferredOption([{id:3}],"invalid")?.id).toBe(3);
 });
 it("valida pestañas y categorías persistidas",()=>{
  expect(recipeSection("CRUST")).toBe("CRUST");
  expect(recipeSection("invalid")).toBe("PREP");
  expect(stockCategory("Ingredientes")).toBe("Ingredientes");
  expect(stockCategory("invalid")).toBe("");
 });
});
