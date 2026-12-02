import { SIZES } from "./doughRecipe";
import { stockQuantity } from "./inventoryPolicy";

export const PRODUCTION_KINDS=["ADN","SAUCE","DOUGH"] as const;
export type ProductionKind=typeof PRODUCTION_KINDS[number];
export const ADN_FORMULA={oil:1000,oregano:18,garlic:12} as const;
export const SAUCE_BASE_GRAMS=4000;
export const PRODUCTION_NAMES={ADN:"ADN Alentó",SAUCE:"Salsa de tomate preparada",DOUGH:"Masa Alentó"};
export const INPUT_SLOTS={
  ADN:[{key:"oil",label:"Aceite",unit:"ml"},{key:"oregano",label:"Orégano en polvo",unit:"g"},{key:"garlic",label:"Ajo en polvo",unit:"g"}],
  SAUCE:[{key:"tomato",label:"Pasta de tomate comprada",unit:"g"},{key:"oil",label:"Aceite",unit:"ml"},{key:"sugar",label:"Azúcar",unit:"g"},{key:"salt",label:"Sal",unit:"g"}],
  DOUGH:[{key:"flour",label:"Harina",unit:"g"},{key:"water",label:"Agua",unit:"ml"},{key:"adn",label:"ADN Alentó",unit:"g"},{key:"sugar",label:"Azúcar",unit:"g"},{key:"salt",label:"Sal",unit:"g"},{key:"yeast",label:"Levadura",unit:"g"}],
};
export const OUTPUTS={
  ADN:[{key:"adn",name:"ADN Alentó",unit:"g",weight:1}],
  SAUCE:[{key:"sauce",name:"Salsa de tomate preparada",unit:"g",weight:1}],
  DOUGH:[{key:"personal",name:"Masa personal",unit:"unidad",weight:SIZES.personal},{key:"mediana",name:"Masa mediana",unit:"unidad",weight:SIZES.mediana},{key:"grande",name:"Masa grande",unit:"unidad",weight:SIZES.grande},{key:"extra",name:"Masa extra grande",unit:"unidad",weight:SIZES.extra}],
};
// El agua potable de la masa conserva la cantidad de hidratación en masa; para ML se usa la equivalencia operativa aproximada 1 G = 1 ML. Las referencias históricas en G conservan su unidad y cantidad. No aplica a aceites ni otros líquidos.
export function productionInputUnit(kind:ProductionKind,key:string,stockUnit:string,fallback=stockUnit){
  if(kind==="DOUGH"&&key==="water"&&(stockUnit==="g"||stockUnit==="ml"))return stockUnit;
  return INPUT_SLOTS[kind].find(s=>s.key===key)?.unit??fallback;
}
export type RecipeInput={key:string;itemId:number;quantity:number|null;recipeUnit?:string};
export type RecipeConfig={inputs:RecipeInput[];outputs:{key:string;itemId:number}[]};
export type DoughSource={id:number;counts:Record<string,number>;ingredients:Record<string,number>};
export type PlannedQuantity={itemId:number;quantity:number;weight:number};
export class ProductionInputError extends Error {}
export function productionKind(value:unknown):ProductionKind{
  if(typeof value!=="string"||!PRODUCTION_KINDS.some(k=>k===value))throw new ProductionInputError("Preparación inválida.");
  return value as ProductionKind;
}
export function positiveId(value:unknown){
  const n=typeof value==="number"||typeof value==="string"&&/^\d+$/.test(value)?Number(value):NaN;if(!Number.isSafeInteger(n)||n<=0||n>2147483647)throw new ProductionInputError("Referencia inválida.");return n;
}
export function amount(value:unknown,unit:string,zero=false){
  try{return stockQuantity(value,unit,zero);}catch{throw new ProductionInputError("Cantidad inválida para "+unit+".");}
}
export function roundQuantity(n:number){return Math.round(n*1000)/1000;}
export function readRecipeInputs(kind:ProductionKind,value:unknown):RecipeInput[]{
  if(!Array.isArray(value)||value.length<INPUT_SLOTS[kind].length||value.length>30)throw new ProductionInputError("Completa los ingredientes de la receta.");
  const inputs=value.map((raw:unknown)=>{
    if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new ProductionInputError("Ingrediente inválido.");
    const r=raw as Record<string,unknown>;
    const key=String(r.key??"");
    const slot=INPUT_SLOTS[kind].find(s=>s.key===key);
    if(!slot&&(kind!=="SAUCE"||!/^extra[1-9][0-9]?$/.test(key)))throw new ProductionInputError("Ingrediente no permitido.");
    const quantity=kind==="SAUCE"?(key==="tomato"?SAUCE_BASE_GRAMS:amount(r.quantity,"g")):null;
    return {key,itemId:positiveId(r.itemId),quantity};
  });
  if(new Set(inputs.map(r=>r.key)).size!==inputs.length||new Set(inputs.map(r=>r.itemId)).size!==inputs.length||INPUT_SLOTS[kind].some(s=>!inputs.some(r=>r.key===s.key)))throw new ProductionInputError("Selecciona una referencia diferente para cada ingrediente.");
  return inputs;
}
export function makeProductionPlan(kind:ProductionKind,config:RecipeConfig,body:Record<string,unknown>,dough?:DoughSource){
  let inputQuantities:Record<string,number>={};
  let outputQuantities:Record<string,number>={};
  if(kind==="DOUGH"){
    if(!dough)throw new ProductionInputError("Selecciona una preparación de masa guardada.");
    inputQuantities=dough.ingredients;
    const actual=body.counts;
    if(!actual||typeof actual!=="object"||Array.isArray(actual))throw new ProductionInputError("Confirma las bolas obtenidas.");
    for(const o of OUTPUTS.DOUGH){
      const n=amount((actual as Record<string,unknown>)[o.key],"unidad",true);
      if(n>(dough.counts[o.key]??0))throw new ProductionInputError("El rendimiento supera lo planificado. Corrige la preparación antes de registrarla.");
      outputQuantities[o.key]=n;
    }
  }else{
    const scale=amount(body.scale,"g");
    if(scale>1000)throw new ProductionInputError("Cantidad de lotes fuera de rango.");
    inputQuantities=kind==="ADN"?Object.fromEntries(Object.entries(ADN_FORMULA).map(([key,q])=>[key,q*scale])):Object.fromEntries(config.inputs.map(r=>[r.key,(r.quantity??0)*scale]));
    outputQuantities={[OUTPUTS[kind][0].key]:amount(body.yieldGrams,"g")};
  }
  const inputs=config.inputs.map(r=>({itemId:r.itemId,quantity:amount(roundQuantity(inputQuantities[r.key]??0),"g"),weight:1}));
  const outputs=OUTPUTS[kind].map(o=>{
    const ref=config.outputs.find(r=>r.key===o.key);
    if(!ref)throw new ProductionInputError("Configura todas las referencias de salida.");
    return {itemId:ref.itemId,quantity:amount(outputQuantities[o.key]??0,o.unit,true),weight:o.weight};
  }).filter(r=>r.quantity>0);
  if(!outputs.length)throw new ProductionInputError("Registra al menos un producto obtenido.");
  if(new Set([...inputs,...outputs].map(r=>r.itemId)).size!==inputs.length+outputs.length)throw new ProductionInputError("No se permite consumir la misma referencia que se produce.");
  return {inputs,outputs};
}
// Reparto de centavos exacto por peso nominal de los productos aprovechables.
export function allocateCents(total:bigint,outputs:PlannedQuantity[]){
  const weights=outputs.map(r=>BigInt(Math.round(r.quantity*1000))*BigInt(r.weight));
  const sum=weights.reduce((a,b)=>a+b,BigInt(0));
  if(sum<=BigInt(0)||total<BigInt(0))throw new ProductionInputError("Rendimiento inválido.");
  const rows=weights.map((w,i)=>({i,value:total*w/sum,remainder:total*w%sum}));
  let remaining=total-rows.reduce((a,r)=>a+r.value,BigInt(0));
  for(const r of [...rows].sort((a,b)=>a.remainder===b.remainder?a.i-b.i:a.remainder>b.remainder?-1:1)){
    if(remaining===BigInt(0))break;r.value+=BigInt(1);remaining-=BigInt(1);
  }
  return rows.map(r=>r.value);
}
