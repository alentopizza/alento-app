import {describe,it,expect} from "vitest";
import {commercialRecipeMapping,commercialTotals,commercialReturnsStock,combinedMilli,mappedCommercialIds} from "./inventoryCommercialPolicy";
const items=[
 {id:1,name:"Masa personal",unit:"unidad",category:"Preparaciones",autoCommercial:true},
 {id:2,name:"Queso",unit:"g",category:"Ingredientes",autoCommercial:true},
 {id:3,name:"Caja",unit:"unidad",category:"Empaques",autoCommercial:true},
 {id:4,name:"Otro",unit:"g",category:"Ingredientes",autoCommercial:false},
];
const row=(itemId:number,quantity:number,unit:string,phase="PRODUCTION")=>({itemId,quantity,unit,phase,mode:"ADD",condition:"ALL"});
const base={kind:"BASE",sizeId:10,targetId:0,confirmed:true,lines:[row(1,1,"unidad"),row(2,80.125,"g"),row(3,1,"unidad","PACKAGING"),row(4,10,"g")]};
const side={kind:"SIDE",sizeId:0,targetId:20,confirmed:true,lines:[row(1,2,"unidad"),row(2,15,"g")]};
const mapping=()=>commercialRecipeMapping([base,side],items,new Set([10]),new Set([20]));
describe("descuento comercial por pedido",()=>{
 it("solo bases y acompañantes vigentes confirmados y seleccionados",()=>{
  expect(mappedCommercialIds(mapping())).toEqual([1,2,3]);
  expect(commercialRecipeMapping([{...base,kind:"FLAVOR"}, {...side,confirmed:false}],items,new Set([10]),new Set([20]))).toEqual({});
  expect(commercialRecipeMapping([{...base,lines:[{...base.lines[0],condition:"STORE"}]}],items,new Set([10]),new Set())).toEqual({});
 });
 it("mitades, pizzas personalizadas y multiplicidad de combos sin duplicar sabores",()=>{
  const config={kind:"PIZZA",size:{id:10},flavors:[{},{}]};
  expect(commercialTotals([{productId:99,quantity:2,configuration:config},{productId:98,quantity:1,configuration:{...config,kind:"PIZZA_CUSTOM"}}],mapping())).toEqual({"1":3000,"2":240375,"3":3000});
  expect(commercialTotals([{productId:99,quantity:2,configuration:{kind:"COMBO",pizzas:[{size:{id:10}},{size:{id:10}}],groups:[{selections:[{productId:20,quantity:3}]}]}}],mapping())).toEqual({"1":16000,"2":410500,"3":4000});
 });
 it("acompañante directo y cantidades exactas junto a bebidas",()=>{
  expect(commercialTotals([{productId:20,quantity:2,configuration:{kind:"STANDARD"}}],mapping())).toEqual({"1":4000,"2":30000});
  expect(combinedMilli({"9":2},{"2":80125})).toEqual({"9":2000,"2":80125});
  expect(commercialReturnsStock("CONFIRMED")).toBe(true);
  expect(commercialReturnsStock("PREPARING")).toBe(false);
  expect(commercialReturnsStock("PREPARED")).toBe(false);
 });
});
