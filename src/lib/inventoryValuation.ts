import type { Prisma } from "@prisma/client";
import { calculateInventoryCost } from "./inventoryCostPolicy";

// La base de costo se conserva; compras y movimientos siguen siendo la única fuente
// de verdad para el promedio. No se agregan escrituras al flujo de pedidos.
export async function inventoryValuation(tx:Prisma.TransactionClient,itemId:number,balance:Prisma.Decimal){
  const basis=await tx.inventoryCostBasis.findFirst({where:{itemId},orderBy:{id:"desc"}});
  const ledger=await tx.inventoryMovement.findMany({where:{itemId,...(basis?.lastMovementId!=null?{id:{gt:basis.lastMovementId}}:{})},orderBy:{id:"asc"},select:{id:true,kind:true,quantity:true,balanceAfter:true,orderId:true,productionCost:true,productionRestoreCost:true,purchase:{select:{amount:true}}}});
  const cost=calculateInventoryCost(basis?{balance:basis.balance.toFixed(3),unitCost:basis.unitCost.toFixed(8)}:null,ledger.map(m=>({kind:m.kind,quantity:m.quantity.toFixed(3),balanceAfter:m.balanceAfter.toFixed(3),orderId:m.orderId,purchaseAmount:m.purchase?.amount.toFixed(2)??null,productionAmount:m.productionCost?.toFixed(2)??null,productionRestoreCost:m.productionRestoreCost?.toFixed(12)??null})),balance.toFixed(3));
  return {...cost,basisAt:basis?.createdAt??null,basisId:basis?.id??null,lastMovementId:ledger.length?ledger[ledger.length-1].id:basis?.lastMovementId??null};
}
