import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import type { requireStaffSession } from "@/lib/auth";
import { assertCashDateEditable } from "@/lib/cashRegisterLock";
import { inventoryValuation } from "@/lib/inventoryValuation";
import { staffAuditActor,writeAuditLog } from "@/lib/auditLog";
import { voidBlock,bogotaDate } from "@/lib/inventoryVoidPolicy";
type Staff=Awaited<ReturnType<typeof requireStaffSession>>;
export class VoidConflict extends Error {}
export async function voidInventoryMovement(tx:Prisma.TransactionClient,staff:Staff,itemId:number,movementId:number,reason:string){
 // Order shared with purchase registration: item -> purchase -> cash session.
 await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id=${itemId} FOR UPDATE`;
 const item=await tx.inventoryItem.findUnique({where:{id:itemId}});
 const original=await tx.inventoryMovement.findUnique({where:{id:movementId},include:{purchase:true}});
 if(!item||!original||original.itemId!==itemId)throw new VoidConflict("Movimiento no encontrado.");
 if(original.voidedAt)throw new VoidConflict("Este movimiento ya fue anulado.");
 if(original.purchase)await tx.$queryRaw`SELECT id FROM "InventoryPurchase" WHERE id=${original.purchase.id} FOR UPDATE`;
 const purchase=original.purchase?await tx.inventoryPurchase.findUnique({where:{id:original.purchase.id}}):null;
 await tx.$executeRaw`LOCK TABLE "CashRegisterSession" IN SHARE ROW EXCLUSIVE MODE`;
 const now=new Date();
 let session;
 try{session=await assertCashDateEditable(original.createdAt,tx);const current=await assertCashDateEditable(now,tx);if(current.id!==session.id)throw Error();}catch{throw new VoidConflict("El movimiento debe pertenecer a la sesión de Caja abierta.");}
 const latest=await tx.inventoryMovement.findFirst({where:{itemId},orderBy:{id:"desc"},select:{id:true}});
 const basis=await tx.inventoryCostBasis.findFirst({where:{itemId},orderBy:{id:"desc"}});
 const blocked=voidBlock(original,latest?.id??null,session,now,basis);
 if(blocked)throw new VoidConflict(blocked);
 if(!item.balance.eq(original.balanceAfter))throw new VoidConflict("El saldo cambió. Actualiza la ficha.");
 const restored=item.balance.minus(original.quantity);
 if(restored.lt(0))throw new VoidConflict("La anulación dejaría un saldo negativo.");
 if(original.kind==="PURCHASE"&&!purchase)throw new VoidConflict("La compra no tiene trazabilidad completa.");
 const before=await inventoryValuation(tx,itemId,item.balance);
 const restoredCost=await inventoryValuation(tx,itemId,restored,original.id);
 let cashEffect="NONE";
 if(purchase?.cashExpenseId!=null){
   const expenseId=purchase.cashExpenseId;
   await tx.$queryRaw`SELECT id FROM "CashExpense" WHERE id=${expenseId} FOR UPDATE`;
   const expense=await tx.cashExpense.findUnique({where:{id:expenseId},include:{payrollPayment:true}});
   if(!expense||expense.payrollPayment||expense.driverId!==null||!expense.amount.eq(purchase.amount))throw new VoidConflict("El pago vinculado requiere revisión administrativa.");
   if(expense.source==="INVENTORY_PURCHASE"){
     let paymentSession;
     try{paymentSession=await assertCashDateEditable(expense.occurredAt,tx);}catch{throw new VoidConflict("El pago pertenece a otra sesión de Caja.");}
     if(paymentSession.id!==session.id||bogotaDate(expense.occurredAt)!==bogotaDate(now))throw new VoidConflict("El pago no pertenece al día y sesión actuales.");
     await tx.inventoryPurchase.update({where:{id:purchase.id},data:{cashExpenseId:null}});
     await tx.cashExpense.delete({where:{id:expenseId}});
     await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"CASH_EXPENSE_DELETED",entityType:"CASH_EXPENSE",entityId:expenseId,before:expense,summary:"Anulación de compra #"+purchase.id+" · "+reason,source:"api/inventario"});
     cashEffect="REVERSED";
   }else if(expense.source==="MANUAL"&&purchase.paymentMethod==="Salida histórica"){
     await tx.inventoryPurchase.update({where:{id:purchase.id},data:{cashExpenseId:null}});
     cashEffect="LEGACY_PRESERVED";
   }else throw new VoidConflict("El origen del pago requiere revisión administrativa.");
 }else if(purchase?.paidAt)throw new VoidConflict("No se pudo verificar el pago de la compra.");
 const key=randomUUID();
 const reversal=await tx.inventoryMovement.create({data:{requestKey:key,requestHash:key,itemId,kind:"MANUAL_REVERSAL",quantity:original.quantity.negated(),balanceAfter:restored,note:"Anulación movimiento #"+original.id+" · "+reason,actorId:staff.userId,actorName:staff.name,reversalOfId:original.id,productionRestoreCost:restoredCost.averageCost}});
 await tx.inventoryMovement.update({where:{id:original.id},data:{voidedAt:now}});
 await tx.inventoryItem.update({where:{id:itemId},data:{balance:restored}});
 await tx.cashRegisterSession.update({where:{id:session.id},data:{updatedAt:now}});
 await writeAuditLog(tx,{actor:staffAuditActor(staff),action:"INVENTORY_MOVEMENT_VOIDED",entityType:"INVENTORY_MOVEMENT",entityId:original.id,before:{movement:original,purchase,valuation:before},after:{reversal,valuation:restoredCost,voidedAt:now,cashEffect},summary:reason,source:"api/inventario"});
 return {ok:true,cashEffect,reversalId:reversal.id};
}
