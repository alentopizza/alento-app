import { describe, expect, it } from "vitest";
import { stockQuantity, stockDelta, purchaseAmount, stockKey, purchaseOptionalText, inventoryEquivalence, compatibleInventoryUnit, convertInventoryQuantity, inventoryStructureEditable } from "./inventoryPolicy";
describe("inventario", () => {
  it("normaliza referencias", () => expect(stockKey("  QUESO  Chédar ")).toBe("queso chedar"));
  it("no admite fracciones de bebidas ni conteos negativos", () => {
    expect(() => stockQuantity(1.5, "unidad")).toThrow();
    expect(() => stockQuantity(-1, "g", true)).toThrow();
    expect(stockQuantity(0, "unidad", true)).toBe(0);
  });
  it("concilia conteos y evita existencias negativas", () => {
    expect(stockDelta("COUNT",39,36)).toEqual({delta:-3,after:36});
    expect(stockDelta("PURCHASE",36,24)).toEqual({delta:24,after:60});
    expect(() => stockDelta("OUT",2,3)).toThrow();
    expect(stockDelta("PURCHASE",-5,2)).toEqual({delta:2,after:-3});
    expect(stockDelta("COUNT",-3,0)).toEqual({delta:3,after:0});
  });
  it("conserva datos opcionales y no inventa proveedor ni estado", () => {
    expect(purchaseOptionalText(undefined,160)).toBe("Sin especificar");
    expect(purchaseOptionalText("   ",300)).toBe("Sin especificar");
    expect(purchaseOptionalText("  Proveedor A ",160)).toBe("Proveedor A");
    expect(purchaseOptionalText("abcdef",3)).toBe("abc");
  });
  it("rechaza valores de compra inválidos", () => {
    expect(purchaseAmount(240000)).toBe(240000);
    expect(() => purchaseAmount(0)).toThrow();
    expect(() => purchaseAmount(2.5)).toThrow();
  });
});

describe("unidades y edición de inventario",()=>{
  it("conserva la unidad base y no exige equivalencia si coincide",()=>{
    expect(convertInventoryQuantity(1000,"ml","ml",null)).toBe(1000);
    expect(convertInventoryQuantity(18,"g","g",null)).toBe(18);
  });
  it("convierte en ambas direcciones con equivalencia medida",()=>{
    expect(convertInventoryQuantity(1000,"ml","g",920)).toBe(920);
    expect(convertInventoryQuantity(500,"ml","g",920)).toBe(460);
    expect(convertInventoryQuantity(920,"g","ml",920)).toBe(1000);
    expect(convertInventoryQuantity(1,"g","ml",920)).toBe(1.087);
  });
  it("bloquea conversiones no verificadas y equivalencias inválidas",()=>{
    expect(compatibleInventoryUnit("ml","g")).toBe(true);
    expect(compatibleInventoryUnit("unidad","g")).toBe(false);
    for(const value of [null,"",0,-1,"abc",1000001])expect(()=>convertInventoryQuantity(1000,"ml","g",value)).toThrow();
    expect(()=>convertInventoryQuantity(1,"unidad","g",920)).toThrow();
    expect(inventoryEquivalence("")).toBeNull();
  });
  it("solo permite cambios estructurales sin saldo, historial o vínculo",()=>{
    expect(inventoryStructureEditable(0,false,false)).toBe(true);
    expect(inventoryStructureEditable(0,true,false)).toBe(false);
    expect(inventoryStructureEditable(0,false,true)).toBe(false);
    expect(inventoryStructureEditable(10,false,false)).toBe(false);
    expect(inventoryStructureEditable(-1,false,false)).toBe(false);
  });
});
