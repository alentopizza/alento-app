import { describe, expect, it } from "vitest";
import { doughDisplayQuantity, doughExactQuantity } from "./doughPresentation";
import { calculatePreparation } from "./doughRecipe";

describe("presentación de cantidades de masa",()=>{
  it("muestra el ejemplo aprobado sin alterar el cálculo",()=>{
    const p=calculatePreparation({personal:10,mediana:10,grande:4,extra:1});
    expect(p.totalBalls).toBe(25);
    expect(p.totalWeightGrams).toBe(8580);
    expect([p.flour,p.water,p.adn,p.sugar,p.salt,p.yeast].map(doughDisplayQuantity)).toEqual(["5.153","2.989","258","103","52","26"]);
    expect(p.flour).toBeCloseTo(5153.153153,6);
    expect(doughExactQuantity(p.flour)).toBe("5.153,153");
  });
  it("conserva cantidades inferiores a un gramo y el cero",()=>{
    expect(doughDisplayQuantity(0)).toBe("0");
    expect(doughDisplayQuantity(0.57)).toBe("0,57");
    expect(doughDisplayQuantity("0.001")).toBe("0,001");
    expect(doughDisplayQuantity(0.0001)).toBe("<0,001");
    expect(doughDisplayQuantity(1.5)).toBe("2");
    expect(doughDisplayQuantity("invalid")).toBe("—");
  });
});
