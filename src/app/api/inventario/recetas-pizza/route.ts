import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import { staffAuditActor, writeAuditLog } from "@/lib/auditLog";
import { reportOperationalIncident } from "@/lib/observability";
import { inventoryValuation } from "@/lib/inventoryValuation";
import { OUTPUTS } from "@/lib/inventoryProductionPolicy";
import { recipeIdentity, recipeId, readPizzaRecipeLines, effectiveCommercialRecipe, commercialNeedsReview, normalizeCommercialLine, eligibleRecipeItem, PizzaRecipeError, type RecipeLine, type PizzaRecipeKind } from "@/lib/inventoryPizzaRecipePolicy";

type Tx=Prisma.TransactionClient;
type Staff=Awaited<ReturnType<typeof requireStaffSession>>;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(message:string,status=400)=>json({error:message},status);
class Conflict extends Error {}
const sizeKey:Record<number,string>={20:"personal",27:"mediana",36:"grande",41:"extra"};
async function catalog(tx:Tx){
  const [sizes,flavors,modifiers,crusts,items,dough,recipes,sides]=await Promise.all([
    tx.pizzaSize.findMany({where:{active:true},orderBy:[{sortOrder:"asc"},{id:"asc"}],select:{id:true,name:true,diameterCm:true}}),
    tx.product.findMany({where:{active:true,type:"PIZZA_SINGLE",category:{slug:"pizzas"}},orderBy:[{sortOrder:"asc"},{name:"asc"},{id:"asc"}],select:{id:true,name:true,imageUrl:true}}),
    tx.product.findMany({where:{active:true,type:"MODIFIER",category:{slug:"ingredientes"}},orderBy:{name:"asc"},select:{id:true,name:true}}),
    tx.pizzaCrust.findMany({where:{active:true},orderBy:{sortOrder:"asc"},select:{id:true,name:true,prices:{select:{sizeId:true}}}}),
    tx.inventoryItem.findMany({orderBy:{name:"asc"},select:{id:true,name:true,category:true,unit:true,balance:true}}),
    tx.inventoryProductionRecipe.findUnique({where:{kind:"DOUGH"},select:{config:true}}),
    tx.inventoryPizzaRecipe.findMany({orderBy:{key:"asc"}}),
    tx.product.findMany({where:{active:true,type:"STANDARD",category:{slug:"antojos",active:true}},orderBy:{name:"asc"},select:{id:true,name:true,description:true,variants:{where:{active:true},select:{id:true,name:true}}}}),
  ]);
  const outputs=(dough?.config as {outputs?:{key:string;itemId:number}[]}|undefined)?.outputs??[];
  const doughIds=outputs.map(o=>o.itemId);
  return {sizes:sizes.map(s=>({...s,weight:OUTPUTS.DOUGH.find(o=>o.key===sizeKey[s.diameterCm])?.weight??null,doughId:outputs.find(o=>o.key===sizeKey[s.diameterCm])?.itemId??null})),flavors,modifiers,crusts,sides,items:items.filter(eligibleRecipeItem),doughIds,recipes};
}
function targetExists(data:Awaited<ReturnType<typeof catalog>>,kind:PizzaRecipeKind,sizeId:number,targetId:number){
  if(kind==="SIDE")return sizeId===0&&data.sides.some(x=>x.id===targetId);
  if(kind==="BASE")return targetId===0;
  if(kind==="FLAVOR")return data.flavors.some(x=>x.id===targetId);
  if(kind==="MODIFIER")return data.modifiers.some(x=>x.id===targetId);
  return data.crusts.some(x=>x.id===targetId&&x.prices.some(p=>p.sizeId===sizeId));
}
export async function GET(){
  try{await requireStaffSession(["ADMIN"]);}catch(e){return fail("Sin acceso.",e instanceof Error&&e.message==="FORBIDDEN"?403:401);}
  try{return json(await prisma.$transaction(tx=>catalog(tx),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000}));}
  catch{await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"PIZZA_RECIPE_READ_FAILED",message:"No fue posible consultar recetas de pizzas.",source:"api/inventario/recetas-pizza"});return fail("No fue posible consultar las recetas.",500);}
}
export async function POST(request:NextRequest){
  let staff:Staff;
  try{staff=await requireStaffSession(["ADMIN"]);}catch(e){return fail("Sin acceso.",e instanceof Error&&e.message==="FORBIDDEN"?403:401);}
  let body:Record<string,unknown>;
  try{body=await request.json();if(!body||typeof body!=="object"||Array.isArray(body))return fail("Solicitud inválida.");}catch{return fail("Solicitud inválida.");}
  try{
    const identity=recipeIdentity(body);
    const saving=body.action==="SAVE";
    if(!saving&&body.action!=="ESTIMATE")return fail("Operación inválida.");
    // Un único costo para todos los pedidos. Se ignora el canal de clientes anteriores.
    if(typeof body.confirmed!=="boolean")return fail("Indica el estado de la receta.");
    const confirmed=body.confirmed;
    const revision=recipeId(body.revision,true);
    const result=await prisma.$transaction(async tx=>{
      // Orden compartido con EDIT de inventario. No se modifican saldos ni pedidos.
      await tx.$executeRaw`LOCK TABLE "InventoryProductionRecipe" IN SHARE MODE`;
      await tx.$executeRaw`LOCK TABLE "InventoryPizzaRecipe" IN SHARE ROW EXCLUSIVE MODE`;
      const data=await catalog(tx);
      const size=data.sizes.find(s=>s.id===identity.sizeId);
      if((identity.kind!=="SIDE"&&!size)||!targetExists(data,identity.kind,identity.sizeId,identity.targetId))throw new PizzaRecipeError("Tamaño o producto no disponible.");
      if(identity.kind==="SIDE"&&data.sides.find(s=>s.id===identity.targetId)?.variants.length)throw new PizzaRecipeError("Este acompañante tiene variantes activas. Se requiere definir recetas por variante antes de configurarlo.");
      const previous=data.recipes.find(r=>r.key===identity.key);
      if((previous?.revision??0)!==revision)throw new Conflict("La receta cambió. Actualiza antes de guardar.");
      const base=data.recipes.find(r=>r.key==="BASE:"+identity.sizeId+":0");
      const inherited=identity.kind==="FLAVOR"?(base?.lines as RecipeLine[]|undefined)??[]:[];
      const baseReview=identity.kind==="FLAVOR"&&commercialNeedsReview(inherited,data.items);
      const previousReview=Boolean(previous&&commercialNeedsReview(previous.lines as RecipeLine[],data.items));
      if(saving&&previousReview&&body.reviewUnified!==true)throw new PizzaRecipeError("Revisa y acepta la unificación de la receta anterior antes de guardar.");
      if(confirmed&&baseReview)throw new PizzaRecipeError("Unifica y confirma primero la base de este tamaño.");
      if(identity.kind==="FLAVOR"&&recipeId(body.baseRevision,true)!==(base?.revision??0))throw new Conflict("La base cambió. Actualiza la receta.");
      if(confirmed&&identity.kind==="FLAVOR"&&!base?.confirmed)throw new PizzaRecipeError("Confirma primero la base de este tamaño.");
      const raw=Array.isArray(body.lines)?body.lines:[];
      if(!Array.isArray(body.lines)||raw.some(r=>!r||typeof r!=="object"||r.condition!=="ALL"))throw new PizzaRecipeError("Actualiza el editor: las recetas aplican a todos los pedidos.");
      const normalizedBase=inherited.map(r=>normalizeCommercialLine(r,data.items));
      const lines=readPizzaRecipeLines(identity.kind,raw,data.items,normalizedBase,data.doughIds,size?.doughId??null,confirmed);
      if(commercialNeedsReview(lines,data.items))throw new PizzaRecipeError("La etapa se determina automáticamente por la categoría del insumo.");
      if(saving){
        const saved=await tx.inventoryPizzaRecipe.upsert({where:{key:identity.key},create:{...identity,confirmed,lines},update:{confirmed,lines,revision:{increment:1}}});
        // Al editar una base, las especialidades deben revisarse de nuevo.
        if(identity.kind==="BASE")await tx.inventoryPizzaRecipe.updateMany({where:{kind:"FLAVOR",sizeId:identity.sizeId,confirmed:true},data:{confirmed:false,revision:{increment:1}}});
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_PIZZA_RECIPE_SAVED",entityType:"INVENTORY_PIZZA_RECIPE",entityId:identity.key,before:previous,after:saved,source:"api/inventario/recetas-pizza"});
        return {recipe:saved};
      }
      const effective=effectiveCommercialRecipe(inherited,lines,data.items);
      const ids=[...new Set(effective.map(r=>r.itemId))].sort((a,b)=>a-b);
      for(const id of ids)await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${id} FOR UPDATE`;
      const current=await tx.inventoryItem.findMany({where:{id:{in:ids}}});
      const costs=new Map<number,string|null>();
      for(const item of current){
        const value=await inventoryValuation(tx,item.id,item.balance);
        costs.set(item.id,value.averageCost??value.referenceCost);
      }
      const rows=effective.map(r=>{
        const item=current.find(i=>i.id===r.itemId);
        if(!item||item.unit!==r.unit)throw new PizzaRecipeError("Actualiza las referencias de inventario.");
        const average=costs.get(r.itemId);
        return {...r,name:item.name,cost:average==null?null:new Prisma.Decimal(average).times(r.quantity).toFixed(2)};
      });
      const complete=rows.every(r=>r.cost!==null)&&(identity.kind!=="FLAVOR"||Boolean(base?.confirmed&&!baseReview))&&(identity.kind!=="BASE"||Boolean(size?.doughId&&lines.some(r=>r.itemId===size.doughId)))&&(identity.kind==="FLAVOR"?lines.length>0||confirmed:rows.length>0||confirmed)&&!previousReview;
      const sumCosts=(group:typeof rows)=>group.every(r=>r.cost!==null)?group.reduce((sum,r)=>sum.plus(r.cost??0),new Prisma.Decimal(0)).toFixed(2):null;
      const baseIds=new Set(inherited.map(r=>r.itemId));
      const baseCost=identity.kind==="FLAVOR"&&base?.confirmed&&!baseReview?sumCosts(rows.filter(r=>baseIds.has(r.itemId))):null;
      const flavorCost=identity.kind==="FLAVOR"&&(lines.length>0||confirmed)?sumCosts(rows.filter(r=>!baseIds.has(r.itemId))):null;
      return {rows,total:complete?sumCosts(rows):null,baseCost,flavorCost};
    },{timeout:30000});
    return json(result);
  }catch(e){
    if(e instanceof PizzaRecipeError||e instanceof Conflict)return fail(e.message,e instanceof Conflict?409:400);
    await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"PIZZA_RECIPE_WRITE_FAILED",message:"No fue posible guardar o estimar la receta.",source:"api/inventario/recetas-pizza"});
    return fail("No fue posible completar la operación.",500);
  }
}
