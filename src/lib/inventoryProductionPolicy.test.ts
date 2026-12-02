import { describe, it, expect } from "vitest";
import { makeProductionPlan, allocateCents, readRecipeInputs, productionInputUnit, INPUT_SLOTS, OUTPUTS, type ProductionKind, type RecipeConfig } from "./inventoryProductionPolicy";
import { calculatePreparation } from "./doughRecipe";
import { convertInventoryQuantity } from "./inventoryPolicy";

const config=(kind:ProductionKind):RecipeConfig=>({inputs:INPUT_SLOTS[kind].map((s,i)=>({key:s.key,itemId:i+1,quantity:kind==="SAUCE"?(s.key==="tomato"?4000:100):null})),outputs:OUTPUTS[kind].map((s,i)=>({key:s.key,itemId:100+i}))});
describe("recetas de preparaciones",()=>{
  it("escala el ADN y exige rendimiento medido, sin convertir ml a gramos",()=>{
    const p=makeProductionPlan("ADN",config("ADN"),{scale:"2",yieldGrams:"1850"});
    expect(p.inputs.map(r=>r.quantity)).toEqual([2000,36,24]);
    expect(p.outputs[0].quantity).toBe(1850);
    expect(()=>makeProductionPlan("ADN",config("ADN"),{scale:1,yieldGrams:""})).toThrow();
  });
  it("conserva la base de salsa y permite cantidades configurables",()=>{
    const recipe=config("SAUCE");
    const p=makeProductionPlan("SAUCE",recipe,{scale:0.5,yieldGrams:2900});
    expect(p.inputs.map(r=>r.quantity)).toEqual([2000,50,50,50]);
    expect(p.outputs[0].quantity).toBe(2900);
    expect(()=>readRecipeInputs("SAUCE",recipe.inputs.slice(0,2))).toThrow();
    expect(()=>readRecipeInputs("SAUCE",recipe.inputs.map(r=>({...r,itemId:1})))).toThrow();
  });
  it("calcula por harina o por bolas y conserva los tamaños oficiales",()=>{
    const p=calculatePreparation({personal:100,inputMode:"FLOUR",flourGrams:12500});
    expect(p.valid).toBe(true);
    expect(p.theoreticalWeightGrams).toBeCloseTo(20812.5);
    expect(p.adn).toBe(625);
    expect(p.totalWeightGrams).toBe(19000);
    expect(calculatePreparation({personal:110,inputMode:"FLOUR",flourGrams:12500}).valid).toBe(false);
    expect(calculatePreparation({personal:1,mediana:1,grande:1,extra:1}).totalWeightGrams).toBe(1935);
  });
  it("usa ML para el agua de masa y conserva referencias históricas en G",()=>{
    expect(INPUT_SLOTS.DOUGH.find(s=>s.key==="water")?.unit).toBe("ml");
    const p=calculatePreparation({personal:100,inputMode:"FLOUR",flourGrams:12500});
    expect(p.water).toBeCloseTo(7250,6);
    for(const unit of ["g","ml"]){
      expect(productionInputUnit("DOUGH","water",unit)).toBe(unit);
      expect(convertInventoryQuantity(p.water,productionInputUnit("DOUGH","water",unit),unit,null)).toBe(7250);
    }
    expect(productionInputUnit("ADN","oil","g")).toBe("ml");
    expect(()=>convertInventoryQuantity(1000,productionInputUnit("ADN","oil","g"),"g",null)).toThrow();
    expect(productionInputUnit("DOUGH","flour","ml")).toBe("g");
  });
  it("consume la receta guardada y contabiliza solo las bolas aprovechables",()=>{
    const counts={personal:2,mediana:1,grande:0,extra:0};
    const p=calculatePreparation(counts);
    const dough={id:1,counts,ingredients:{flour:p.flour,water:p.water,adn:p.adn,sugar:p.sugar,salt:p.salt,yeast:p.yeast}};
    const actual={...counts,personal:1};
    const plan=makeProductionPlan("DOUGH",config("DOUGH"),{counts:actual},dough);
    expect(plan.outputs.map(r=>r.quantity)).toEqual([1,1]);
    expect(plan.inputs[0].quantity).toBeCloseTo(p.flour,3);
    expect(()=>makeProductionPlan("DOUGH",config("DOUGH"),{counts:{...counts,personal:3}},dough)).toThrow();
    expect(()=>makeProductionPlan("DOUGH",config("DOUGH"),{counts:{personal:0,mediana:0,grande:0,extra:0}},dough)).toThrow();
  });
  it("distribuye centavos por peso y conserva todo el valor del lote",()=>{
    const rows=[{itemId:1,quantity:1,weight:190},{itemId:2,quantity:1,weight:345}];
    const costs=allocateCents(BigInt(100001),rows);
    expect(costs.reduce((sum,n)=>sum+n,BigInt(0))).toBe(BigInt(100001));
    expect(costs[1]>costs[0]).toBe(true);
    expect(allocateCents(BigInt(1),[{itemId:1,quantity:1,weight:1},{itemId:2,quantity:1,weight:1}])).toEqual([BigInt(1),BigInt(0)]);
  });
});
