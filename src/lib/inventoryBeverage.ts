import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { writeAuditLog } from "@/lib/auditLog";
import { beverageTotals, beverageDeltas, cancellationReturnsStock, preserveDispatchedConsumption, type InventoryQuantities } from "@/lib/inventoryBeveragePolicy";

export class InventoryOrderConflict extends Error {}
type Tx = Prisma.TransactionClient;

function quantities(value: Prisma.JsonValue): InventoryQuantities {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Registro de inventario inválido.");
  const result: InventoryQuantities = {};
  for (const [key, count] of Object.entries(value)) {
    if (!/^\d+$/.test(key) || typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) throw new Error("Registro de inventario inválido.");
    result[key] = count;
  }
  return result;
}

// El orden de bloqueos es pedido -> referencias ordenadas por ID. Los movimientos manuales usan el mismo bloqueo de referencia.
export async function lockTrackedOrder(tx: Tx, orderId: number) {
  const tracked = await tx.inventoryOrderTracking.findUnique({where:{orderId},select:{orderId:true}});
  if (!tracked) return false;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
  return true;
}
export async function lockInventoryOrder(tx: Tx, orderId: number, expectedUpdatedAt: Date) {
  if (!await lockTrackedOrder(tx,orderId)) return;
  const order = await tx.order.findUnique({where:{id:orderId},select:{updatedAt:true}});
  if (!order || order.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
    throw new InventoryOrderConflict("El pedido cambió. Actualízalo antes de volver a intentar.");
  }
}
export async function inventoryOrderStatusMatches(tx: Tx, orderId: number, expectedStatus: string) {
  if (!await lockTrackedOrder(tx,orderId)) return true;
  const order = await tx.order.findUnique({where:{id:orderId},select:{status:true}});
  return order?.status === expectedStatus;
}

async function apply(tx: Tx, orderId: number, previous: InventoryQuantities, next: InventoryQuantities, source: string) {
  const deltas = beverageDeltas(previous,next);
  if (!deltas.length) return;
  const order = await tx.order.findUniqueOrThrow({where:{id:orderId},select:{sequenceNumber:true,source:true}});
  const code = order.source + "-" + String(order.sequenceNumber ?? orderId).padStart(4,"0");
  for (const {itemId,delta} of deltas) {
    await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ${itemId} FOR UPDATE`;
    const item = await tx.inventoryItem.findUniqueOrThrow({where:{id:itemId}});
    // El piloto no bloquea ventas por faltantes teóricos. El saldo negativo queda visible y auditable.
    const updated = await tx.inventoryItem.update({where:{id:itemId},data:{balance:{increment:delta}}});
    const requestKey = randomUUID();
    const movement = await tx.inventoryMovement.create({data:{
      requestKey,requestHash:requestKey,itemId,orderId,kind:delta<0?"SALE":"SALE_RETURN",
      quantity:delta,balanceAfter:updated.balance,note:(delta<0?"Descuento por pedido ":"Reintegro por pedido ")+code,
      actorId:null,actorName:"Sistema · "+code,
    }});
    await writeAuditLog(tx,{actor:{type:"SYSTEM",name:"Inventario automático"},action:"INVENTORY_MOVEMENT_CREATED",entityType:"INVENTORY_MOVEMENT",entityId:movement.id,summary:movement.note,before:{balance:item.balance},after:movement,metadata:{orderId,code},source});
  }
}
export async function beginBeverageTracking(tx: Tx, orderId: number, source: string) {
  // Excluye cambios de activación durante la captura; no importa pedidos históricos.
  await tx.$executeRaw`LOCK TABLE "InventoryBeverageLink" IN SHARE MODE`;
  const links = await tx.inventoryBeverageLink.findMany({where:{active:true},select:{productId:true,itemId:true}});
  if (!links.length) return;
  const mapping: InventoryQuantities = Object.fromEntries(links.map(link=>[String(link.productId),link.itemId]));
  await tx.inventoryOrderTracking.create({data:{orderId,mapping,applied:{}}});
  await reconcileBeverageTracking(tx,orderId,source);
}
export async function reconcileBeverageTracking(tx: Tx, orderId: number, source: string, previousStatus?: string) {
  const tracked = await tx.inventoryOrderTracking.findUnique({where:{orderId}});
  if (!tracked) return;
  const lines = await tx.orderItem.findMany({where:{orderId},select:{productId:true,quantity:true,configuration:true}});
  const previous = quantities(tracked.applied);
  const ordered = beverageTotals(lines,quantities(tracked.mapping));
  const next = previousStatus && !cancellationReturnsStock(previousStatus) ? preserveDispatchedConsumption(previous,ordered) : ordered;
  await apply(tx,orderId,previous,next,source);
  await tx.inventoryOrderTracking.update({where:{orderId},data:{applied:next}});
}
export async function cancelBeverageTracking(tx: Tx, orderId: number, previousStatus: string, source: string) {
  const tracked = await tx.inventoryOrderTracking.findUnique({where:{orderId}});
  if (!tracked || !cancellationReturnsStock(previousStatus)) return;
  await apply(tx,orderId,quantities(tracked.applied),{},source);
  await tx.inventoryOrderTracking.update({where:{orderId},data:{applied:{}}});
}
