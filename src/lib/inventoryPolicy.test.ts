import { describe, expect, it } from "vitest";
import { stockQuantity, stockDelta, purchaseAmount, stockKey, purchaseOptionalText } from "./inventoryPolicy";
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
