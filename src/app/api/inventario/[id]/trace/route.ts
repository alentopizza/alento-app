import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import { inventoryValuation } from "@/lib/inventoryValuation";
import { parseInitialCost } from "@/lib/inventoryCostPolicy";
import { staffAuditActor, writeAuditLog } from "@/lib/auditLog";
import { reportOperationalIncident } from "@/lib/observability";
import { TRACE_PAGE_SIZE, traceFilters } from "@/lib/inventoryTracePolicy";

const fail=(error:string,status=400)=>NextResponse.json({error},{status});

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  let staff:Awaited<ReturnType<typeof requireStaffSession>>;
  try{staff=await requireStaffSession(["ADMIN","CASHIER"]);}catch(e){return fail("Sin acceso.",e instanceof Error&&e.message==="FORBIDDEN"?403:401);}
  const {id:rawId}=await params;
  const itemId=Number(rawId);
  if(!/^\d+$/.test(rawId)||!Number.isSafeInteger(itemId)||itemId<=0||itemId>2147483647)return fail("Referencia inválida.");
  let filters:ReturnType<typeof traceFilters>;
  try{filters=traceFilters(request.nextUrl.searchParams);}catch(e){return fail(e instanceof Error?e.message:"Filtros inválidos.");}
  const {from,until,view,kind,page}=filters;
  const take=TRACE_PAGE_SIZE;
  const skip=(page-1)*take;
  const interval={...(from?{gte:from}:{}),...(until?{lt:until}:{})};
  const movementWhere={itemId,createdAt:interval};
  const purchaseWhere={itemId,receivedAt:interval};
  try{
    const result=await prisma.$transaction(async tx=>{
      const item=await tx.inventoryItem.findUnique({where:{id:itemId},select:{id:true,name:true,category:true,unit:true,balance:true,minimum:true,beverageLink:{select:{active:true,activatedAt:true}}}});
      if(!item)return null;
      const [groups,buys,paid,valuation]=await Promise.all([
        tx.inventoryMovement.groupBy({by:["kind"],where:movementWhere,_sum:{quantity:true},_count:{_all:true}}),
        tx.inventoryPurchase.aggregate({where:purchaseWhere,_sum:{quantity:true,amount:true},_count:{_all:true}}),
        tx.inventoryPurchase.aggregate({where:{...purchaseWhere,paidAt:{not:null}},_sum:{amount:true}}),
        inventoryValuation(tx,itemId,item.balance)
      ]);
      const totalFor=(k:string)=>groups.find(g=>g.kind===k)?._sum.quantity?.toString()??"0";
      const bought=buys._sum.amount??new Prisma.Decimal(0);
      const paidAmount=paid._sum.amount??new Prisma.Decimal(0);
      const summary={
        boughtQuantity:buys._sum.quantity?.toString()??"0", boughtAmount:bought.toString(),
        purchaseCount:buys._count._all, paidAmount:paidAmount.toString(), pendingAmount:bought.minus(paidAmount).toString(),
        salesOut:new Prisma.Decimal(totalFor("SALE")).negated().toString(),
        salesReturned:totalFor("SALE_RETURN"), manualOut:new Prisma.Decimal(totalFor("OUT")).negated().toString(),
        ...valuation,
        canSetCost:staff.roles.includes("ADMIN")&&item.balance.gt(0)&&valuation.averageCost===null,
      };
      if(view==="PURCHASES"){
        const rows=await tx.inventoryPurchase.findMany({where:purchaseWhere,orderBy:[{receivedAt:"desc"},{id:"desc"}],skip,take,select:{id:true,quantity:true,amount:true,packages:true,supplier:true,condition:true,invoice:true,expiresAt:true,receivedAt:true,paidAt:true,paymentMethod:true,cashExpenseId:true}});
        return {item,summary,view,page,take,total:buys._count._all,rows:rows.map(p=>({...p,unitCost:p.quantity.gt(0)?p.amount.dividedBy(p.quantity).toDecimalPlaces(12).toString():null}))};
      }
      const where={...movementWhere,...(kind?{kind}:{})};
      const rows=await tx.inventoryMovement.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}],skip,take,select:{id:true,kind:true,quantity:true,balanceAfter:true,note:true,actorName:true,orderId:true,createdAt:true,productionBatchId:true,productionCost:true,purchase:{select:{id:true,amount:true,quantity:true,invoice:true,supplier:true}}}});
      const total=groups.filter(g=>!kind||g.kind===kind).reduce((sum,g)=>sum+g._count._all,0);
      return {item,summary,view,page,take,total,rows};
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
    if(!result)return fail("Insumo no encontrado.",404);
    return NextResponse.json(result,{headers:{"Cache-Control":"private, no-store"}});
  }catch{
    await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"INVENTORY_TRACE_FAILED",message:"No fue posible consultar la ficha del insumo.",source:"api/inventario/trace"});
    return fail("No fue posible consultar la ficha. Intenta actualizar.",500);
  }
}

class CostConflict extends Error {}
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  let staff:Awaited<ReturnType<typeof requireStaffSession>>;
  try{staff=await requireStaffSession(["ADMIN"]);}catch(e){return fail("Solo administración puede registrar el costo.",e instanceof Error&&e.message==="FORBIDDEN"?403:401);}
  const {id:rawId}=await params;
  const itemId=Number(rawId);
  if(!/^\d+$/.test(rawId)||!Number.isSafeInteger(itemId)||itemId<=0||itemId>2147483647)return fail("Referencia inválida.");
  let body:{unitCost?:unknown;expectedBalance?:unknown;expectedMovementId?:unknown;expectedBasisId?:unknown};
  let unitCost:string;
  try{
    body=await request.json();
    if(!body||typeof body!=="object"||Array.isArray(body))return fail("Solicitud inválida.");
    unitCost=parseInitialCost(body.unitCost);
    if(typeof body.expectedBalance!=="string"||!/^\d{1,13}(?:\.\d{1,3})?$/.test(body.expectedBalance))return fail("Saldo esperado inválido.");
    for(const value of [body.expectedMovementId,body.expectedBasisId]){
      if(value!==null&&(typeof value!=="number"||!Number.isInteger(value)||value<=0||value>2147483647))return fail("Referencia de valoración inválida.");
    }
  }catch(e){return fail(e instanceof Error?e.message:"Costo inválido.");}
  try{
    await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${itemId} FOR UPDATE`;
      const item=await tx.inventoryItem.findUnique({where:{id:itemId},select:{id:true,name:true,balance:true}});
      if(!item||!item.balance.gt(0))throw new CostConflict("No hay existencias positivas para valorar.");
      const current=await inventoryValuation(tx,itemId,item.balance);
      if(current.averageCost!==null)throw new CostConflict("El inventario ya tiene un costo calculado.");
      if(!item.balance.eq(body.expectedBalance as string)||current.lastMovementId!==body.expectedMovementId||current.basisId!==body.expectedBasisId)throw new CostConflict("Las existencias cambiaron. Actualiza la ficha antes de guardar.");
      const basis=await tx.inventoryCostBasis.create({data:{itemId,lastMovementId:current.lastMovementId,balance:item.balance,unitCost}});
      await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_COST_REGISTERED",entityType:"INVENTORY_ITEM",entityId:itemId,summary:"Costo de existencias registrado: "+item.name,before:current,after:basis,source:"api/inventario"});
    },{timeout:15000});
    return NextResponse.json({ok:true},{headers:{"Cache-Control":"private, no-store"}});
  }catch(e){
    if(e instanceof CostConflict)return fail(e.message,409);
    await reportOperationalIncident({level:"ERROR",category:"INVENTORY",code:"INVENTORY_COST_FAILED",message:"No fue posible registrar el costo del insumo.",source:"api/inventario"});
    return fail("No fue posible guardar el costo. Actualiza la ficha antes de reintentar.",500);
  }
}
