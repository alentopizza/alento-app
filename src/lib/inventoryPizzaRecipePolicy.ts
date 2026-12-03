import { stockQuantity, INVENTORY_CATEGORIES } from "./inventoryPolicy";

export const PIZZA_RECIPE_KINDS=["BASE","FLAVOR","MODIFIER","CRUST","SIDE"] as const;
export type PizzaRecipeKind=typeof PIZZA_RECIPE_KINDS[number];
export const CONDITIONS=["ALL","TAKEAWAY","STORE","DELIVERY","PICKUP"] as const;
export type RecipeCondition=typeof CONDITIONS[number];
export const CONDITIONS_LABEL:Record<RecipeCondition,string>={ALL:"Todos los pedidos",TAKEAWAY:"Domicilio y para llevar",STORE:"En el local",DELIVERY:"Solo domicilio",PICKUP:"Solo para llevar"};
export const CHANNELS=["DELIVERY","PICKUP","STORE"] as const;
export type RecipeChannel=typeof CHANNELS[number];
export type RecipeLine={itemId:number;quantity:number;unit:string;condition:RecipeCondition;mode:"ADD"|"REPLACE";phase:"PRODUCTION"|"PACKAGING"};
export type PizzaRecipe={key:string;kind:PizzaRecipeKind;sizeId:number;targetId:number;revision:number;confirmed:boolean;lines:RecipeLine[]};
export type RecipeReference={id:number;name:string;category:string;unit:string};
export class PizzaRecipeError extends Error {}
export function recipeId(value:unknown,zero=false){
  const n=typeof value==="number"?value:typeof value==="string"&&/^\d+$/.test(value)?Number(value):NaN;
  if(!Number.isSafeInteger(n)||n<(zero?0:1)||n>2147483647)throw new PizzaRecipeError("Identificador inválido.");
  return n;
}
export function recipeIdentity(body:Record<string,unknown>){
  const kind=PIZZA_RECIPE_KINDS.find(k=>k===body.kind);
  if(!kind)throw new PizzaRecipeError("Tipo de receta inválido.");
  const sizeId=recipeId(body.sizeId,kind==="SIDE"),targetId=recipeId(body.targetId,kind==="BASE");
  if(kind==="SIDE"&&sizeId!==0)throw new PizzaRecipeError("Los acompañantes no tienen tamaño de pizza.");
  if(kind==="BASE"&&targetId!==0)throw new PizzaRecipeError("Base inválida.");
  return {kind,sizeId,targetId,key:kind+":"+sizeId+":"+targetId};
}
export function eligibleRecipeItem(item:RecipeReference){
  return ["Ingredientes","Suministros","Empaques","Preparaciones","Otros insumos"].includes(item.category)&&["g","ml","unidad"].includes(item.unit);
}
// La base del tamaño es la única fuente de sus cantidades. Una especialidad
// puede agregar únicamente ingredientes/preparaciones culinarias no heredados.
export function eligibleFlavorItem(item:RecipeReference,base:RecipeLine[],doughIds:number[]){
  return eligibleRecipeItem(item)&&["Ingredientes","Preparaciones"].includes(item.category)&&!doughIds.includes(item.id)&&!base.some(r=>r.itemId===item.id);
}
export function flavorLineConflict(line:Pick<RecipeLine,"itemId"|"mode">,base:RecipeLine[],items:RecipeReference[],doughIds:number[]){
  const item=items.find(i=>i.id===line.itemId);
  return line.mode!=="ADD"||!item||!eligibleFlavorItem(item,base,doughIds);
}
export function readPizzaRecipeLines(kind:PizzaRecipeKind,raw:unknown,items:RecipeReference[],base:RecipeLine[],doughIds:number[],expectedDoughId:number|null,confirmed:boolean):RecipeLine[]{
  if(!Array.isArray(raw)||raw.length>100)throw new PizzaRecipeError("Lista de insumos inválida.");
  const seen=new Set<number>();
  const rows=raw.map((value:unknown):RecipeLine=>{
    if(!value||typeof value!=="object"||Array.isArray(value))throw new PizzaRecipeError("Insumo inválido.");
    const r=value as Record<string,unknown>,itemId=recipeId(r.itemId);
    const item=items.find(i=>i.id===itemId);
    if(!item||!eligibleRecipeItem(item)||item.unit!==r.unit)throw new PizzaRecipeError("Referencia no disponible o unidad modificada.");
    if(seen.has(itemId))throw new PizzaRecipeError("No repitas el mismo insumo dentro de una receta.");
    seen.add(itemId);
    if(r.mode!=="ADD")throw new PizzaRecipeError("No se pueden sustituir las cantidades de la base. Modifica Bases por tamaño.");
    const mode="ADD" as const;
    if(kind==="FLAVOR"&&!eligibleFlavorItem(item,base,doughIds))throw new PizzaRecipeError("La especialidad solo admite ingredientes propios del sabor, no masas, empaques, suministros ni referencias de la base: "+item.name+".");
    if(doughIds.includes(itemId)&&kind!=="SIDE"&&(kind!=="BASE"||itemId!==expectedDoughId))throw new PizzaRecipeError("La masa del tamaño se configura exclusivamente en su base.");
    const condition=CONDITIONS.find(c=>c===r.condition);
    const phase=r.phase==="PRODUCTION"||r.phase==="PACKAGING"?r.phase:null;
    if(!condition||!phase)throw new PizzaRecipeError("Define la condición y etapa de consumo.");
    let quantity:number;
    try{quantity=stockQuantity(r.quantity,item.unit);}catch{throw new PizzaRecipeError("Cantidad inválida para "+item.name+".");}
    if(kind==="BASE"&&itemId===expectedDoughId&&(quantity!==1||condition!=="ALL"||phase!=="PRODUCTION"||item.unit!=="unidad"))throw new PizzaRecipeError("La base debe usar una masa de su tamaño, en todos los pedidos.");
    return {itemId,quantity,unit:item.unit,condition,mode,phase};
  });
  if(confirmed&&kind==="SIDE"&&!rows.length)throw new PizzaRecipeError("Agrega los insumos de la porción antes de confirmar.");
  if(confirmed&&kind==="BASE"&&(!expectedDoughId||!rows.some(r=>r.itemId===expectedDoughId)))throw new PizzaRecipeError("Vincula una masa del tamaño antes de confirmar la base.");
  return rows;
}
export function appliesTo(condition:RecipeCondition,channel:RecipeChannel){
  return condition==="ALL"||condition===channel||condition==="TAKEAWAY"&&channel!=="STORE";
}
// Solo simulación administrativa de una pizza completa, no contabiliza pedidos.
export function effectiveRecipe(base:RecipeLine[],extra:RecipeLine[],channel:RecipeChannel){
  const replaced=new Set(extra.filter(r=>r.mode==="REPLACE").map(r=>r.itemId));
  const all=[...base.filter(r=>!replaced.has(r.itemId)),...extra].filter(r=>r.quantity>0&&appliesTo(r.condition,channel));
  const merged=new Map<string,RecipeLine>();
  for(const r of all){
    const key=r.itemId+":"+r.phase;
    const previous=merged.get(key);
    if(previous&&previous.unit!==r.unit)throw new PizzaRecipeError("Unidades incompatibles.");
    merged.set(key,{...r,quantity:Math.round(((previous?.quantity??0)+r.quantity)*1000)/1000});
  }
  return [...merged.values()];
}

// La operación de Alentó utiliza la misma receta en todos los canales.
export function commercialPhase(item:Pick<RecipeReference,"category">):RecipeLine["phase"]{
  return item.category==="Empaques"?"PACKAGING":"PRODUCTION";
}
export function normalizeCommercialLine(line:RecipeLine,items:RecipeReference[]):RecipeLine{
  const item=items.find(i=>i.id===line.itemId);
  return {...line,condition:"ALL",phase:item?commercialPhase(item):line.phase};
}
export function commercialNeedsReview(lines:RecipeLine[],items:RecipeReference[]){
  return lines.some(line=>{const normalized=normalizeCommercialLine(line,items);return normalized.condition!==line.condition||normalized.phase!==line.phase;});
}
export function effectiveCommercialRecipe(base:RecipeLine[],extra:RecipeLine[],items:RecipeReference[]){
  return effectiveRecipe(base.map(r=>normalizeCommercialLine(r,items)),extra.map(r=>normalizeCommercialLine(r,items)),"DELIVERY");
}

// Estado de presentación de una especialidad para un tamaño concreto.
export function flavorRecipeStatus(recipe:PizzaRecipe|undefined,base:PizzaRecipe|undefined,items:RecipeReference[],doughIds:number[]=[]){
  if(!recipe)return "PENDING" as const;
  if(commercialNeedsReview(recipe.lines,items)||!base?.confirmed||commercialNeedsReview(base.lines,items)||recipe.lines.some(r=>flavorLineConflict(r,base.lines,items,doughIds)))return "REVIEW" as const;
  return recipe.confirmed?"CONFIRMED" as const:"DRAFT" as const;
}

// Clasificación administrativa: la unidad y el historial se protegen por separado.
// Una referencia vinculada mantiene su función en Cocina, Menú y recetas.
export type CategoryConstraints={
  structural:boolean;
  beverageLinked:boolean;
  productionInput:boolean;
  productionOutput:boolean;
  commercialLinked:boolean;
  flavorLinked:boolean;
};
export function inventoryCategoryOptions(item:RecipeReference,usage:CategoryConstraints):string[]{
  return INVENTORY_CATEGORIES.filter(category=>{
    if(category===item.category)return true;
    if(usage.beverageLinked||usage.productionOutput)return false;
    if(!usage.structural&&(["Bebidas","Preparaciones"].includes(item.category)||["Bebidas","Preparaciones"].includes(category)))return false;
    if(usage.productionInput&&!["Ingredientes","Suministros"].includes(category))return false;
    const candidate={...item,category};
    if(usage.commercialLinked&&!eligibleRecipeItem(candidate))return false;
    if(usage.flavorLinked&&!eligibleFlavorItem(candidate,[],[]))return false;
    return true;
  });
}
// Solo se adapta la etapa de la referencia reclasificada; no se normalizan
// condiciones históricas ni cantidades de otras líneas.
export function reclassifyRecipeLines(lines:RecipeLine[],itemId:number,category:string):RecipeLine[]{
  return lines.map(line=>line.itemId===itemId?{...line,phase:commercialPhase({category})}:line);
}
