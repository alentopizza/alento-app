import {describe,it,expect} from "vitest";
import {inventoryQuantity,inventoryExactQuantity,inventoryMoney,inventoryUnitCost} from "./inventoryPresentation";
describe("presentación de inventario",()=>{
 it("redondea cantidades y pesos sin alterar signo",()=>{
  expect(inventoryQuantity("4948.468")).toBe("4.948");
  expect(inventoryQuantity("1439.937")).toBe("1.440");
  expect(inventoryQuantity(-1439.937)).toBe("-1.440");
  expect(inventoryMoney("26.93")).toBe("$ 27");
  expect(inventoryMoney("10.36")).toBe("$ 10");
 });
 it("no oculta cantidades ni costos positivos o negativos menores a uno",()=>{
  expect(inventoryQuantity(-0.3)).toBe("-0,3");
  expect(inventoryQuantity(0.3)).toBe("0,3");
  expect(inventoryQuantity(0)).toBe("0");
  expect(inventoryUnitCost("0.025")).toBe("$ 0,025");
  expect(inventoryMoney("0.3")).toBe("$ <1");
  expect(inventoryExactQuantity("1439.937")).toBe("1.439,937");
 });
});
