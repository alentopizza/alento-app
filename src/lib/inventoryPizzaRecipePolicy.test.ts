import { describe,it,expect } from "vitest";
import { readPizzaRecipeLines,effectiveRecipe,recipeIdentity,eligibleRecipeItem,commercialNeedsReview,effectiveCommercialRecipe,normalizeCommercialLine,flavorRecipeStatus,eligibleFlavorItem,flavorLineConflict,type PizzaRecipe,type RecipeLine,type RecipeReference,type PizzaRecipeKind ,inventoryCategoryOptions,reclassifyRecipeLines} from "./inventoryPizzaRecipePolicy";
const items:RecipeReference[]=[
 {id:1,name:"Masa personal",category:"Preparaciones",unit:"unidad"},
 {id:2,name:"Caja 20 x 20",category:"Empaques",unit:"unidad"},
 {id:3,name:"Lamina 20 x 20",category:"Empaques",unit:"unidad"},
 {id:4,name:"Queso",category:"Ingredientes",unit:"g"},
 {id:5,name:"Masa mediana",category:"Preparaciones",unit:"unidad"},
 {id:6,name:"Bebida",category:"Bebidas",unit:"unidad"},
 {id:7,name:"Jamon",category:"Ingredientes",unit:"g"}
];
const line=(itemId:number,quantity:number,unit:string,condition:RecipeLine["condition"]="ALL",phase:RecipeLine["phase"]="PRODUCTION",mode:RecipeLine["mode"]="ADD"):RecipeLine=>({itemId,quantity,unit,condition,phase,mode});
const base=[line(1,1,"unidad"),line(2,1,"unidad","TAKEAWAY","PACKAGING"),line(3,1,"unidad","TAKEAWAY","PACKAGING"),line(4,150,"g")];
const validate=(kind:PizzaRecipeKind,rows:unknown,confirmed=true)=>readPizzaRecipeLines(kind,rows,items,kind==="FLAVOR"?base:[],[1,5],1,confirmed);
describe("recetas administrativas de pizza",()=>{
 it("usa identidad por tamano y destino",()=>{
  expect(recipeIdentity({kind:"BASE",sizeId:3,targetId:0}).key).toBe("BASE:3:0");
  expect(recipeIdentity({kind:"FLAVOR",sizeId:3,targetId:9}).key).toBe("FLAVOR:3:9");
  expect(()=>recipeIdentity({kind:"BASE",sizeId:3,targetId:9})).toThrow();
 });
 it("aplica empaques segun canal",()=>{
  expect(validate("BASE",base)).toEqual(base);
  expect(effectiveRecipe(base,[],"DELIVERY")).toEqual(base);
  expect(effectiveRecipe(base,[],"PICKUP")).toEqual(base);
  expect(effectiveRecipe(base,[],"STORE")).toEqual([base[0],base[3]]);
 });
 it("protege cantidades heredadas y admite únicamente ingredientes propios del sabor",()=>{
  const extra=validate("FLAVOR",[line(7,60,"g")]);
  expect(effectiveRecipe(base,extra,"DELIVERY")).toEqual([...base,...extra]);
  for(const rows of [[line(4,180,"g","ALL","PRODUCTION","REPLACE")],[line(4,30,"g")],[line(4,0,"g","ALL","PRODUCTION","REPLACE")],[line(2,1,"unidad")],[line(5,1,"unidad")],[line(6,1,"unidad")]])expect(()=>validate("FLAVOR",rows)).toThrow();
  expect(eligibleFlavorItem({id:8,name:"Porta pizza",category:"Suministros",unit:"unidad"},base,[1,5])).toBe(false);
  expect(eligibleFlavorItem({id:9,name:"Preparación de pollo",category:"Preparaciones",unit:"g"},base,[1,5])).toBe(true);
  expect(flavorLineConflict(line(7,60,"g"),base,items,[1,5])).toBe(false);
  expect(flavorLineConflict(line(4,30,"g"),base,items,[1,5])).toBe(true);
  expect(flavorLineConflict(line(7,60,"g","ALL","PRODUCTION","REPLACE"),base,items,[1,5])).toBe(true);
 });
 it("protege masa, unidades, bebidas y duplicados",()=>{
  for(const rows of [[line(5,1,"unidad")],[line(1,2,"unidad")],[line(1,1,"unidad","STORE")],[line(1,1,"unidad","ALL","PACKAGING")],[...base,line(6,1,"unidad")],[...base,line(4,10,"g")],[...base,line(7,1,"ml")],[...base,line(7,-1,"g")],[line(1,0.5,"unidad")]])expect(()=>validate("BASE",rows)).toThrow();
  expect(()=>validate("FLAVOR",[line(1,1,"unidad")])).toThrow();
  expect(()=>validate("MODIFIER",[line(4,1,"g","ALL","PRODUCTION","REPLACE")])).toThrow();
  expect(()=>validate("FLAVOR",[line(2,0,"unidad","ALL","PACKAGING","REPLACE")])).toThrow();
  expect(eligibleRecipeItem(items[5])).toBe(false);
 });
 it("distingue borradores de bases confirmadas",()=>{
  expect(validate("BASE",[],false)).toEqual([]);
  expect(()=>validate("BASE",[])).toThrow();
  expect(validate("CRUST",[])).toEqual([]);
  expect(()=>validate("BASE",[{...base[0],quantity:""}])).toThrow();
 });
});

describe("recetas comerciales unificadas y acompañantes",()=>{
 it("usa el producto sin tamaño de pizza",()=>{
  expect(recipeIdentity({kind:"SIDE",sizeId:0,targetId:9}).key).toBe("SIDE:0:9");
  expect(()=>recipeIdentity({kind:"SIDE",sizeId:3,targetId:9})).toThrow();
  expect(()=>recipeIdentity({kind:"SIDE",sizeId:0,targetId:0})).toThrow();
  expect(()=>recipeIdentity({kind:"FLAVOR",sizeId:0,targetId:9})).toThrow();
 });
 it("permite masa preparada y cantidades independientes para acompañantes",()=>{
  expect(validate("SIDE",[line(1,2,"unidad"),line(4,120,"g")])).toHaveLength(2);
  expect(()=>validate("SIDE",[])).toThrow();
  expect(validate("SIDE",[],false)).toEqual([]);
  expect(()=>validate("SIDE",[line(6,1,"unidad")])).toThrow();
  expect(()=>validate("SIDE",[line(1,0.5,"unidad")])).toThrow();
 });
 it("detecta condiciones antiguas y calcula un costo único sin perder líneas",()=>{
  expect(commercialNeedsReview(base,items)).toBe(true);
  const normalized=base.map(r=>normalizeCommercialLine(r,items));
  expect(commercialNeedsReview(normalized,items)).toBe(false);
  expect(effectiveCommercialRecipe(base,[],items)).toEqual(normalized);
  expect(normalizeCommercialLine(line(2,1,"unidad"),items).phase).toBe("PACKAGING");
  expect(base[1].condition).toBe("TAKEAWAY");
  expect(effectiveCommercialRecipe(base,[line(4,180,"g","ALL","PRODUCTION","REPLACE")],items).find(r=>r.itemId===4)?.quantity).toBe(180);
 });
});

describe("estado visual de especialidades por tamaño",()=>{
 const recipe:PizzaRecipe={key:"FLAVOR:1:7",kind:"FLAVOR",sizeId:1,targetId:7,revision:1,confirmed:true,lines:[]};
 const baseRecipe:PizzaRecipe={key:"BASE:1:0",kind:"BASE",sizeId:1,targetId:0,revision:1,confirmed:true,lines:[line(1,1,"unidad"),line(4,150,"g")]};
 it("distingue pendiente, borrador y configurada",()=>{
  expect(flavorRecipeStatus(undefined,baseRecipe,items)).toBe("PENDING");
  expect(flavorRecipeStatus({...recipe,confirmed:false},baseRecipe,items)).toBe("DRAFT");
  expect(flavorRecipeStatus(recipe,baseRecipe,items)).toBe("CONFIRMED");
 });
 it("no muestra configurada cuando la base o las condiciones requieren revisión",()=>{
  expect(flavorRecipeStatus(recipe,undefined,items)).toBe("REVIEW");
  expect(flavorRecipeStatus(recipe,{...baseRecipe,confirmed:false},items)).toBe("REVIEW");
  expect(flavorRecipeStatus(recipe,{...baseRecipe,lines:base},items)).toBe("REVIEW");
  expect(flavorRecipeStatus({...recipe,lines:[line(7,20,"g","STORE")]},baseRecipe,items)).toBe("REVIEW");
  expect(flavorRecipeStatus({...recipe,lines:[line(4,20,"g")]},baseRecipe,items,[1,5])).toBe("REVIEW");
  expect(flavorRecipeStatus({...recipe,lines:[line(4,20,"g","ALL","PRODUCTION","REPLACE")]},baseRecipe,items,[1,5])).toBe("REVIEW");
  expect(flavorRecipeStatus({...recipe,lines:[line(5,1,"unidad")]},baseRecipe,items,[1,5])).toBe("REVIEW");
 });
});

describe("reclasificación segura de inventario",()=>{
 const constraints={structural:false,beverageLinked:false,productionInput:false,productionOutput:false,commercialLinked:false,flavorLinked:false};
 const box={id:21,name:"Caja 20x20",category:"Suministros",unit:"unidad"};
 it("permite corregir cajas vinculadas sin cambiar unidad ni cantidades",()=>{
  expect(inventoryCategoryOptions(box,{...constraints,commercialLinked:true})).toContain("Empaques");
  expect(inventoryCategoryOptions(box,{...constraints,commercialLinked:true})).not.toContain("Aseo");
  const lines:RecipeLine[]=[{itemId:21,quantity:1,unit:"unidad",condition:"ALL",mode:"ADD",phase:"PRODUCTION"},{itemId:22,quantity:80,unit:"g",condition:"STORE",mode:"ADD",phase:"PRODUCTION"}];
  const next=reclassifyRecipeLines(lines,21,"Empaques");
  expect(next).toEqual([{...lines[0],phase:"PACKAGING"},lines[1]]);
  expect(lines[0].phase).toBe("PRODUCTION");
  expect(reclassifyRecipeLines(next,21,"Suministros")).toEqual(lines);
 });
 it("protege bebidas, preparaciones y usos culinarios",()=>{
  expect(inventoryCategoryOptions({...box,category:"Bebidas"},{...constraints,beverageLinked:true})).toEqual(["Bebidas"]);
  expect(inventoryCategoryOptions({...box,category:"Preparaciones"},{...constraints,productionOutput:true})).toEqual(["Preparaciones"]);
  expect(inventoryCategoryOptions(box,{...constraints,productionInput:true})).toEqual(expect.arrayContaining(["Suministros","Ingredientes"]));
  expect(inventoryCategoryOptions(box,{...constraints,productionInput:true})).not.toContain("Empaques");
  expect(inventoryCategoryOptions({...box,category:"Ingredientes"},{...constraints,commercialLinked:true,flavorLinked:true})).toEqual(["Ingredientes"]);
  expect(inventoryCategoryOptions(box,constraints)).not.toContain("Preparaciones");
  expect(inventoryCategoryOptions(box,constraints)).not.toContain("Bebidas");
  expect(inventoryCategoryOptions(box,{...constraints,structural:true})).toContain("Bebidas");
 });
});
