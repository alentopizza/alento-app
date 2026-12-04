import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import { staffAuditActor, writeAuditLog } from "@/lib/auditLog";
import { reportOperationalIncident } from "@/lib/observability";
import { inventoryValuation } from "@/lib/inventoryValuation";
import { stockKey, compatibleInventoryUnit, inventoryEquivalence, convertInventoryQuantity } from "@/lib/inventoryPolicy";
import { INPUT_SLOTS, OUTPUTS, PRODUCTION_NAMES, productionKind, positiveId, productionInputUnit, readRecipeInputs, makeProductionPlan, allocateCents, ProductionInputError, type ProductionKind, type RecipeConfig } from "@/lib/inventoryProductionPolicy";

type Staff=Awaited<ReturnType<typeof requireStaffSession>>;
type Tx=Prisma.TransactionClient;
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
const json=(data:unknown)=>NextResponse.json(data,{headers:{"Cache-Control":"private, no-store"}});
const hash=(data:unknown)=>createHash("sha256").update(JSON.stringify(data)).digest("hex");
const costText=(cents:bigint)=>new Prisma.Decimal(cents.toString()).dividedBy(100).toFixed(2);
class Conflict extends Error {}

async function saveRecipe(tx:Tx,kind:ProductionKind,body:Record<string,unknown>,staff:Staff){
  const inputs=readRecipeInputs(kind,body.inputs);
  await tx.$executeRaw`LOCK TABLE "InventoryProductionRecipe" IN SHARE ROW EXCLUSIVE MODE`;
  const previous=await tx.inventoryProductionRecipe.findUnique({where:{kind}});
  if((previous?.revision??0)!==Number(body.revision))throw new Conflict("La receta cambió. Actualiza antes de guardar.");
  for(const id of inputs.map(r=>r.itemId).sort((a,b)=>a-b))await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${id} FOR UPDATE`;
  const items=await tx.inventoryItem.findMany({where:{id:{in:inputs.map(r=>r.itemId)}}});
  const adn=kind==="DOUGH"?await tx.inventoryProductionRecipe.findUnique({where:{kind:"ADN"}}):null;
  const adnId=adn?(adn.config as unknown as RecipeConfig).outputs[0]?.itemId:undefined;
  for(const input of inputs){
    const item=items.find(i=>i.id===input.itemId);
    const slot=INPUT_SLOTS[kind].find(s=>s.key===input.key);
    if(!item||!["Ingredientes","Suministros","Preparaciones"].includes(item.category)||!compatibleInventoryUnit(slot?.unit??item.unit,item.unit)||!["g","ml"].includes(item.unit))throw new ProductionInputError("Referencia o unidad inválida: "+(slot?.label??input.key)+".");
    const raw=(body.inputs as {itemId:unknown;gramsPerLiter?:unknown;expectedUnit?:unknown;expectedEquivalence?:unknown}[]).find(r=>Number(r.itemId)===item.id);
    if(raw?.expectedUnit!==undefined&&raw.expectedUnit!==item.unit)throw new Conflict("La unidad cambió. Actualiza la receta.");
    input.recipeUnit=productionInputUnit(kind,input.key,item.unit);
    if(input.recipeUnit!==item.unit){
      if(!raw||raw.expectedUnit!==item.unit||String(raw.expectedEquivalence??"")!==(item.gramsPerLiter?.toString()??""))throw new Conflict("La unidad o equivalencia cambió. Actualiza la receta.");
      let factor:number|null;
      try{factor=inventoryEquivalence(raw.gramsPerLiter);}catch(e){throw new ProductionInputError(e instanceof Error?e.message:"Equivalencia inválida.");}
      if(factor===null)throw new ProductionInputError("Registra los gramos por litro de "+item.name+".");
      if(!item.gramsPerLiter?.eq(factor)){
        const updated=await tx.inventoryItem.update({where:{id:item.id},data:{gramsPerLiter:factor}});
        await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_ITEM_UPDATED",entityType:"INVENTORY_ITEM",entityId:item.id,before:item,after:updated,source:"api/produccion-inventario"});
      }
    }
    if(kind==="DOUGH"&&input.key==="adn"){
      if(item.id!==adnId||item.category!=="Preparaciones"||item.unit!=="g")throw new ProductionInputError("Configura primero ADN Alentó y selecciona su referencia preparada.");
    }else if(item.category==="Preparaciones")throw new ProductionInputError("Selecciona materia prima para "+(slot?.label??input.key)+".");
  }
  const outputs:RecipeConfig["outputs"]=[];
  for(const output of OUTPUTS[kind]){
    const key=stockKey(output.name);
    let item=await tx.inventoryItem.findUnique({where:{key}});
    if(!item){
      item=await tx.inventoryItem.create({data:{name:output.name,key,unit:output.unit,category:"Preparaciones"}});
      await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_ITEM_CREATED",entityType:"INVENTORY_ITEM",entityId:item.id,after:item,source:"api/produccion-inventario"});
    }
    if(item.category!=="Preparaciones"||item.unit!==output.unit||inputs.some(r=>r.itemId===item.id))throw new ProductionInputError("La referencia "+output.name+" debe pertenecer a Preparaciones y usar "+output.unit+".");
    outputs.push({key:output.key,itemId:item.id});
  }
  const config={inputs,outputs};
  const saved=await tx.inventoryProductionRecipe.upsert({where:{kind},create:{kind,config},update:{config,revision:{increment:1}}});
  await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_PRODUCTION_RECIPE_SAVED",entityType:"INVENTORY_PRODUCTION_RECIPE",entityId:kind,before:previous,after:saved,source:"api/produccion-inventario"});
  return saved;
}
async function buildPlan(tx:Tx,kind:ProductionKind,body:Record<string,unknown>){
  await tx.$executeRaw`LOCK TABLE "InventoryProductionRecipe" IN SHARE MODE`;
  const recipe=await tx.inventoryProductionRecipe.findUnique({where:{kind}});
  if(!recipe)throw new ProductionInputError("Administración debe configurar primero esta receta.");
  const config=recipe.config as unknown as RecipeConfig;
  let dough;
  if(kind==="DOUGH"){
    const id=positiveId(body.doughId);
    await tx.$queryRaw`SELECT id FROM "DoughPreparation" WHERE id=${id} FOR UPDATE`;
    const source=await tx.doughPreparation.findUnique({where:{id},include:{productionBatch:{select:{id:true}}}});
    if(!source)throw new ProductionInputError("Preparación de masa no encontrada.");
    if(source.productionBatch)throw new Conflict("Esta preparación ya ingresó a inventario.");
    dough={id,counts:{personal:source.personalCount,mediana:source.mediumCount,grande:source.largeCount,extra:source.extraLargeCount},ingredients:{flour:Number(source.flourGrams),water:Number(source.waterGrams),adn:Number(source.adnGrams),sugar:Number(source.sugarGrams),salt:Number(source.saltGrams),yeast:Number(source.yeastGrams)}};
  }
  const plan=makeProductionPlan(kind,config,body,dough);
  const ids=[...plan.inputs,...plan.outputs].map(r=>r.itemId).sort((a,b)=>a-b);
  for(const id of ids)await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${id} FOR UPDATE`;
  const items=await tx.inventoryItem.findMany({where:{id:{in:ids}}});
  if(items.length!==ids.length)throw new ProductionInputError("Una referencia ya no existe.");
  const inputs=[];
  for(const row of plan.inputs){
    const item=items.find(i=>i.id===row.itemId)!;
    const configured=config.inputs.find(r=>r.itemId===row.itemId)!;
    const recipeUnit=productionInputUnit(kind,configured.key,item.unit,configured.recipeUnit??item.unit);
    let converted:number;
    try{converted=convertInventoryQuantity(row.quantity,recipeUnit,item.unit,item.gramsPerLiter?.toString()??null);}catch(e){throw new ProductionInputError(item.name+": "+(e instanceof Error?e.message:"Conversión inválida."));}
    const quantity=new Prisma.Decimal(converted);
    // El faltante contable no impide registrar una transformación física real.
    // El costo conocido permite costear el lote aunque falte registrar existencias.
    const valuation=await inventoryValuation(tx,item.id,item.balance);
    const inputUnitCost=valuation.averageCost??valuation.referenceCost??null;
    const cost=inputUnitCost===null?null:quantity.times(inputUnitCost).toFixed(2);
    inputs.push({itemId:item.id,name:item.name,unit:item.unit,recipeUnit,recipeQuantity:row.quantity,gramsPerLiter:item.gramsPerLiter?.toString()??null,quantity:quantity.toFixed(3),balance:item.balance.toFixed(3),lastMovementId:valuation.lastMovementId,basisId:valuation.basisId,averageCost:valuation.averageCost,inputUnitCost,cost});
  }
  const known=inputs.every(r=>r.cost!==null);
  const totalCost=known?inputs.reduce((sum,r)=>sum.plus(r.cost??0),new Prisma.Decimal(0)).toFixed(2):null;
  const allocated=totalCost===null?null:allocateCents(BigInt(new Prisma.Decimal(totalCost).times(100).toFixed(0)),plan.outputs);
  const outputs=[];
  for(const [i,row] of plan.outputs.entries()){
    const item=items.find(x=>x.id===row.itemId)!;
    if(item.category!=="Preparaciones")throw new ProductionInputError("Referencia de resultado inválida: "+item.name+".");
    const valuation=await inventoryValuation(tx,item.id,item.balance);
    outputs.push({itemId:item.id,name:item.name,unit:item.unit,quantity:new Prisma.Decimal(row.quantity).toFixed(3),balance:item.balance.toFixed(3),lastMovementId:valuation.lastMovementId,basisId:valuation.basisId,averageCost:valuation.averageCost,cost:allocated===null?null:costText(allocated[i]),weight:row.weight});
  }
  const snapshot={kind,revision:recipe.revision,doughId:dough?.id??null,inputs,outputs,totalCost};
  return {snapshot,previewHash:hash(snapshot)};
}
// Proyección de los únicos campos operativos autorizados para Cocina.
// Acepta tanto insumos como resultados, incluidos snapshots históricos.
function publicProductionRow(row:{itemId:number;name:string;unit:string;quantity:string;balance:string}){
  return {itemId:row.itemId,name:row.name,unit:row.unit,quantity:row.quantity,balance:row.balance};
}
function visiblePlan(plan:Awaited<ReturnType<typeof buildPlan>>,admin:boolean){
  const {snapshot,previewHash}=plan;
  return {previewHash,completeCost:snapshot.totalCost!==null,inputs:admin?snapshot.inputs:snapshot.inputs.map(publicProductionRow),outputs:admin?snapshot.outputs:snapshot.outputs.map(publicProductionRow),totalCost:admin?snapshot.totalCost:null};
}
type BatchSnapshot=Awaited<ReturnType<typeof buildPlan>>["snapshot"];
async function reverseBatch(tx:Tx,body:Record<string,unknown>,staff:Staff){
  const id=positiveId(body.batchId);
  const reason=typeof body.reason==="string"?body.reason.trim():"";
  if(body.confirmed!==true||reason.length<5||reason.length>300)throw new ProductionInputError("Confirma el error de registro y escribe un motivo (5 a 300 caracteres).");
  await tx.$executeRaw`LOCK TABLE "InventoryProductionBatch" IN SHARE ROW EXCLUSIVE MODE`;
  const batch=await tx.inventoryProductionBatch.findUnique({where:{id}});
  if(!batch)throw new ProductionInputError("Lote no encontrado.");
  if(batch.reversedAt)return {id};
  const snapshot=batch.snapshot as unknown as BatchSnapshot;
  const rows=[...snapshot.inputs,...snapshot.outputs].sort((a,b)=>a.itemId-b.itemId);
  for(const row of rows)await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${row.itemId} FOR UPDATE`;
  const originals=await tx.inventoryMovement.findMany({where:{productionBatchId:id}});
  if(originals.length!==rows.length)throw new Conflict("El lote no tiene una trazabilidad completa para reversión.");
  for(const row of rows){
    const original=originals.find(m=>m.itemId===row.itemId);
    const item=await tx.inventoryItem.findUnique({where:{id:row.itemId}});
    const latest=await tx.inventoryMovement.findFirst({where:{itemId:row.itemId},orderBy:{id:"desc"},select:{id:true}});
    const basis=await tx.inventoryCostBasis.findFirst({where:{itemId:row.itemId},orderBy:{id:"desc"},select:{id:true}});
    if(!original||!item||latest?.id!==original.id||(basis?.id??null)!==row.basisId||!item.balance.eq(original.balanceAfter)||!["PRODUCTION_IN","PRODUCTION_OUT"].includes(original.kind)||!original.balanceAfter.minus(original.quantity).eq(row.balance)||!Object.prototype.hasOwnProperty.call(row,"averageCost"))throw new Conflict("Hay movimientos o cambios de costo posteriores en "+row.name+". No se puede revertir automáticamente.");
  }
  for(const row of rows){
    const original=originals.find(m=>m.itemId===row.itemId)!;
    const movementKey=randomUUID();
    const movement=await tx.inventoryMovement.create({data:{requestKey:movementKey,requestHash:movementKey,itemId:row.itemId,kind:"PRODUCTION_REVERSAL",quantity:original.quantity.negated(),balanceAfter:row.balance,note:"Reversión lote #"+id+" · "+reason,actorId:staff.userId,actorName:staff.name,productionBatchId:id,productionCost:original.productionCost,productionRestoreCost:row.averageCost}});
    await tx.inventoryItem.update({where:{id:row.itemId},data:{balance:row.balance}});
    await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_MOVEMENT_CREATED",entityType:"INVENTORY_MOVEMENT",entityId:movement.id,after:movement,source:"api/produccion-inventario"});
  }
  const updated=await tx.inventoryProductionBatch.update({where:{id},data:{reversedAt:new Date(),reversedById:staff.userId,reversalReason:reason}});
  await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_PRODUCTION_REVERSED",entityType:"INVENTORY_PRODUCTION_BATCH",entityId:id,before:batch,after:updated,source:"api/produccion-inventario"});
  return {id};
}
export async function GET(request:NextRequest){
  let staff:Staff;
  try{staff=await requireStaffSession(["ADMIN","KITCHEN"]);}catch(e){return fail("Sin acceso.",e instanceof Error&&e.message==="FORBIDDEN"?403:401);}
  try{
    const admin=staff.roles.includes("ADMIN");
    const rawId=request.nextUrl.searchParams.get("batchId");
    let batchId:number|undefined;
    if(rawId!==null){try{batchId=positiveId(rawId);}catch{return fail("Lote inválido.");}}
    const [recipes,batches]=await Promise.all([
      prisma.inventoryProductionRecipe.findMany({orderBy:{kind:"asc"}}),
      // Mantener la misma forma de argumentos para que Prisma infiera un único tipo.
      prisma.inventoryProductionBatch.findMany({
        where: batchId === undefined ? {} : { id: batchId },
        take: batchId === undefined ? 50 : 1,
        orderBy: { id: "desc" },
        select: { id:true,kind:true,createdAt:true,actorName:true,totalCost:true,snapshot:true,doughPreparationId:true,reversedAt:true,reversalReason:true },
      }),
    ]);
    if(batchId!==undefined&&!batches.length)return fail("Lote no encontrado.",404);
    const items=admin?await prisma.inventoryItem.findMany({orderBy:{name:"asc"},select:{id:true,name:true,category:true,unit:true,balance:true,gramsPerLiter:true}}):[];
    return json({admin,recipes,items,batches:admin?batches:batches.map(b=>{const snapshot=b.snapshot as unknown as BatchSnapshot;return {id:b.id,kind:b.kind,createdAt:b.createdAt,actorName:b.actorName,doughPreparationId:b.doughPreparationId,reversedAt:b.reversedAt,reversalReason:b.reversalReason,snapshot:{inputs:snapshot.inputs.map(publicProductionRow),outputs:snapshot.outputs.map(publicProductionRow)}};})});
  }catch{
    await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"PRODUCTION_READ_FAILED",message:"No fue posible consultar producción.",source:"api/produccion-inventario"});
    return fail("No fue posible consultar las preparaciones.",500);
  }
}
export async function POST(request:NextRequest){
  let staff:Staff;
  try{staff=await requireStaffSession(["ADMIN","KITCHEN"]);}catch(e){return fail("Sin acceso.",e instanceof Error&&e.message==="FORBIDDEN"?403:401);}
  let body:Record<string,unknown>;
  try{body=await request.json();if(!body||typeof body!=="object"||Array.isArray(body))return fail("Solicitud inválida.");}catch{return fail("Solicitud inválida.");}
  const admin=staff.roles.includes("ADMIN");
  try{
    if(body.action==="REVERSE"){
      if(!admin)return fail("Solo administración puede revertir un lote.",403);
      return json(await prisma.$transaction(tx=>reverseBatch(tx,body,staff),{timeout:30000}));
    }
    const kind=productionKind(body.kind);
    if(body.action==="CONFIGURE"){
      if(!admin)return fail("Solo administración configura recetas.",403);
      return json(await prisma.$transaction(tx=>saveRecipe(tx,kind,body,staff),{timeout:20000}));
    }
    if(body.action==="PREVIEW"){
      return json(visiblePlan(await prisma.$transaction(tx=>buildPlan(tx,kind,body),{timeout:20000}),admin));
    }
    if(body.action!=="POST")return fail("Operación inválida.");
    const requestKey=body.requestKey;
    if(typeof requestKey!=="string"||!/^[-a-zA-Z0-9]{16,100}$/.test(requestKey)||typeof body.previewHash!=="string"||body.confirmed!==true)return fail("Confirma la preparación y su rendimiento.");
    const requestHash=hash(body);
    const result=await prisma.$transaction(async tx=>{
      // Serializa la idempotencia de lotes; después bloquea receta, preparación y referencias en orden.
      await tx.$executeRaw`LOCK TABLE "InventoryProductionBatch" IN SHARE ROW EXCLUSIVE MODE`;
      const previous=await tx.inventoryProductionBatch.findUnique({where:{requestKey}});
      if(previous){
        if(previous.actorId!==staff.userId||previous.requestHash!==requestHash)throw new Conflict("La solicitud ya fue utilizada.");
        return {id:previous.id};
      }
      const plan=await buildPlan(tx,kind,body);
      if(plan.previewHash!==body.previewHash)throw new Conflict("La receta, las existencias o los costos cambiaron. Revisa de nuevo el lote.");
      const {snapshot}=plan;
      if(snapshot.totalCost===null&&body.acceptUnknownCost!==true)throw new ProductionInputError("Confirma que el lote quedará con costo pendiente.");
      const batch=await tx.inventoryProductionBatch.create({data:{requestKey,requestHash,kind,recipeRevision:snapshot.revision,doughPreparationId:snapshot.doughId,snapshot,totalCost:snapshot.totalCost,actorId:staff.userId,actorName:staff.name}});
      for(const [direction,rows] of [["PRODUCTION_OUT",snapshot.inputs],["PRODUCTION_IN",snapshot.outputs]] as const){
        for(const row of rows){
          const delta=new Prisma.Decimal(row.quantity).times(direction==="PRODUCTION_OUT"?-1:1);
          const updated=await tx.inventoryItem.update({where:{id:row.itemId},data:{balance:{increment:delta}}});
          const movementKey=randomUUID();
          const movement=await tx.inventoryMovement.create({data:{requestKey:movementKey,requestHash:movementKey,itemId:row.itemId,kind:direction,quantity:delta,balanceAfter:updated.balance,note:"Lote #"+batch.id+" · "+PRODUCTION_NAMES[kind],actorId:staff.userId,actorName:staff.name,productionBatchId:batch.id,productionCost:row.cost}});
          await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_MOVEMENT_CREATED",entityType:"INVENTORY_MOVEMENT",entityId:movement.id,after:movement,source:"api/produccion-inventario"});
        }
      }
      await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_PRODUCTION_POSTED",entityType:"INVENTORY_PRODUCTION_BATCH",entityId:batch.id,after:batch,source:"api/produccion-inventario"});
      return {id:batch.id};
    },{timeout:30000});
    return json(result);
  }catch(e){
    if(e instanceof ProductionInputError||e instanceof Conflict)return fail(e.message,e instanceof Conflict?409:400);
    await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"PRODUCTION_WRITE_FAILED",message:"No fue posible registrar producción.",source:"api/produccion-inventario"});
    return fail("No fue posible registrar la operación. Consulta el historial antes de reintentar.",500);
  }
}
