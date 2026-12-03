import {describe,it,expect} from "vitest";
import {stockFinancialSummary,type ValuedStock} from "./inventoryStockSummary";
const stock=(category:string,balance:string,minimum:string,averageCost:string|null,inventoryValue:string|null):ValuedStock=>({category,balance,minimum,valuation:{averageCost,inventoryValue}});
describe("resumen financiero de existencias",()=>{
 it("suma valor actual por categoría sin inventar costos",()=>{
  const s=stockFinancialSummary([stock("Bebidas","7","2","5000","35000.00"),stock("Bebidas","3","2",null,null),stock("Preparaciones","4","5","1000","4000.00"),stock("Empaques","0","10",null,"0.00"),stock("Ingredientes","-1","0",null,null)]);
  expect(s.value).toBe("39000.00");expect(s.positive).toBe(3);expect(s.unvalued).toBe(1);expect(s.negative).toBe(1);expect(s.empty).toBe(2);expect(s.low).toBe(1);
  expect(s.categories.find(c=>c.category==="Bebidas")?.value).toBe("35000.00");
  expect(s.restock).toBe("1000.00");expect(s.restockUnknown).toBe(2);expect(s.coverage).toBeCloseTo(66.6667,3);
 });
 it("distingue cero real de ausencia de valor",()=>{
  expect(stockFinancialSummary([stock("Bebidas","0","0",null,"0.00")]).value).toBe("0.00");
  const s=stockFinancialSummary([stock("Ingredientes","2","3",null,null)]);
  expect(s.value).toBeNull();expect(s.restock).toBeNull();expect(s.coverage).toBe(0);
  expect(stockFinancialSummary([]).coverage).toBeNull();
 });
 it("mantiene precisión de costos de peso y no suma compras históricas",()=>{
  const s=stockFinancialSummary([stock("Ingredientes","250","500","0.125","31.25"),stock("Preparaciones","100","100","0.333333333333","33.33")]);
  expect(s.value).toBe("64.58");expect(s.restock).toBe("31.25");expect(s.coverage).toBe(100);
 });
});
