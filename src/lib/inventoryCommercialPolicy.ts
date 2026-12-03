import { isRecord } from "./orderConfiguration";
import { stockQuantity } from "./inventoryPolicy";
import { commercialNeedsReview, eligibleRecipeItem, type RecipeReference, type RecipeLine } from "./inventoryPizzaRecipePolicy";
import type { InventoryQuantities, InventorySaleLine } from "./inventoryBeveragePolicy";

// Cantidades comerciales en milésimas enteras de unidad base. El mapa se congela por pedido.
export type CommercialMapping=Record<string,InventoryQuantities>;
type Reference=RecipeReference & {autoCommercial:boolean;beverageLink?:unknown};
type Recipe={kind:string;sizeId:number;targetId:number;confirmed:boolean;lines:unknown};
const validId=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
export function commercialRecipeMapping(recipes:Recipe[],items:Reference[],sizes:Set<number>,sides:Set<number>,selectedOnly=true):CommercialMapping{
 const mapping:CommercialMapping={};
 const refs=new Map(items.map(i=>[i.id,i]));
 for(const recipe of recipes){
  if(!recipe.confirmed||!Array.isArray(recipe.lines)||!recipe.lines.length||recipe.lines.length>100)continue;
  const key=recipe.kind==="BASE"&&recipe.targetId===0&&sizes.has(recipe.sizeId)?"BASE:"+recipe.sizeId:recipe.kind==="SIDE"&&recipe.sizeId===0&&sides.has(recipe.targetId)?"SIDE:"+recipe.targetId:null;
  if(!key)continue;
  const rows=recipe.lines;
  const quantities:InventoryQuantities={};const seen=new Set<number>();let valid=true;
  for(const row of rows){
   if(!isRecord(row)||!validId(row.itemId)||seen.has(row.itemId)){valid=false;break;}
   const item=refs.get(row.itemId);
   if(!item||!eligibleRecipeItem(item)||row.unit!==item.unit||row.mode!=="ADD"||row.condition!=="ALL"){valid=false;break;}
   seen.add(row.itemId);
   let quantity:number;
   try{quantity=stockQuantity(row.quantity,item.unit);}catch{valid=false;break;}
   if(commercialNeedsReview([row as RecipeLine],[item])){valid=false;break;}
   if(!item.beverageLink&&(!selectedOnly||item.autoCommercial))quantities[String(item.id)]=Math.round(quantity*1000);
  }
  if(valid&&Object.keys(quantities).length)mapping[key]=quantities;
 }
 return mapping;
}
export function mappedCommercialIds(mapping:CommercialMapping){return [...new Set(Object.values(mapping).flatMap(rows=>Object.keys(rows).map(Number)))].sort((a,b)=>a-b);}
export function commercialTotals(lines:InventorySaleLine[],mapping:CommercialMapping):InventoryQuantities{
 const result:InventoryQuantities={};
 function add(prefix:string,id:unknown,count:number){
  if(!validId(id)||!Number.isSafeInteger(count)||count<=0)return;
  for(const [itemId,quantity] of Object.entries(mapping[prefix+id]??{})){
   const total=(result[itemId]??0)+quantity*count;
   if(!Number.isSafeInteger(total))throw new Error("Cantidad de insumos fuera de rango.");
   result[itemId]=total;
  }
 }
 function pizza(value:unknown,count:number){if(isRecord(value)&&isRecord(value.size))add("BASE:",value.size.id,count);}
 for(const line of lines){
  if(!Number.isSafeInteger(line.quantity)||line.quantity<=0||!isRecord(line.configuration))continue;
  const config=line.configuration;
  if(config.kind==="PIZZA"||config.kind==="PIZZA_CUSTOM")pizza(config,line.quantity);
  else if(config.kind==="STANDARD")add("SIDE:",line.productId??config.productId,line.quantity);
  else if(config.kind==="COMBO"){
   for(const part of Array.isArray(config.pizzas)?config.pizzas:[])pizza(part,line.quantity);
   for(const group of Array.isArray(config.groups)?config.groups:[]){
    if(!isRecord(group)||!Array.isArray(group.selections))continue;
    for(const selection of group.selections)if(isRecord(selection)&&typeof selection.quantity==="number"&&Number.isSafeInteger(selection.quantity)&&selection.quantity>0)add("SIDE:",selection.productId,selection.quantity*line.quantity);
   }
  }
 }
 return result;
}
// PREPARING ya puede implicar consumo físico, incluso sin marcar la línea preparada.
export function commercialReturnsStock(status:string){return status==="CONFIRMED"||status==="DRAFT";}
export function combinedMilli(beverages:InventoryQuantities,commercial:InventoryQuantities):InventoryQuantities{
 const result={...commercial};
 for(const [id,count] of Object.entries(beverages)){
  const total=(result[id]??0)+count*1000;
  if(!Number.isSafeInteger(total))throw new Error("Cantidad de inventario fuera de rango.");
  result[id]=total;
 }
 return result;
}
