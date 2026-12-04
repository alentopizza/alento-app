import { Prisma } from "@prisma/client";
import { calculateInventoryCost } from "./inventoryCostPolicy";

const ledgerSelect={id:true,kind:true,quantity:true,balanceAfter:true,orderId:true,initialUnitCost:true,productionCost:true,productionRestoreCost:true,purchase:{select:{amount:true}}} satisfies Prisma.InventoryMovementSelect;
type LedgerRow=Prisma.InventoryMovementGetPayload<{select:typeof ledgerSelect}>;
type Basis=Prisma.InventoryCostBasisGetPayload<{select:{id:true;itemId:true;lastMovementId:true;balance:true;unitCost:true;createdAt:true}}>;
type StockItem={id:number;balance:Prisma.Decimal};
function valueFromLedger(basis:Basis|null,ledger:LedgerRow[],balance:Prisma.Decimal){
  const cost=calculateInventoryCost(basis?{balance:basis.balance.toFixed(3),unitCost:basis.unitCost.toFixed(8)}:null,ledger.map(m=>({kind:m.kind,quantity:m.quantity.toFixed(3),balanceAfter:m.balanceAfter.toFixed(3),orderId:m.orderId,initialUnitCost:m.initialUnitCost?.toFixed(8)??null,purchaseAmount:m.purchase?.amount.toFixed(2)??null,productionAmount:m.productionCost?.toFixed(2)??null,productionRestoreCost:m.productionRestoreCost?.toFixed(12)??null})),balance.toFixed(3));
  return {...cost,basisAt:basis?.createdAt??null,basisId:basis?.id??null,lastMovementId:ledger.length?ledger[ledger.length-1].id:basis?.lastMovementId??null};
}
// Costo de referencia independiente del saldo. No participa en la valoración contable.
async function referenceCosts(tx:Prisma.TransactionClient,ids:number[]){
  const rows=await tx.inventoryMovement.findMany({where:{itemId:{in:ids},voidedAt:null,quantity:{gt:0},OR:[{kind:"PURCHASE",purchase:{isNot:null}},{kind:"INITIAL",initialUnitCost:{not:null}},{kind:"PRODUCTION_IN",productionCost:{not:null},productionBatch:{is:{reversedAt:null}}}]},orderBy:[{itemId:"asc"},{id:"desc"}],distinct:["itemId"],select:{itemId:true,quantity:true,initialUnitCost:true,productionCost:true,purchase:{select:{amount:true}}}});
  const costs=new Map<number,string>();
  for(const row of rows){
    const amount=row.purchase?.amount??row.productionCost;
    const cost=row.initialUnitCost??(amount?amount.dividedBy(row.quantity):null);
    if(cost?.gt(0))costs.set(row.itemId,cost.toFixed(12));
  }
  return costs;
}
// La base de costo y el historial son la única fuente de verdad.
export async function inventoryValuation(tx:Prisma.TransactionClient,itemId:number,balance:Prisma.Decimal,beforeMovementId?:number){
  const basis=await tx.inventoryCostBasis.findFirst({where:{itemId},orderBy:{id:"desc"}});
  const ledger=await tx.inventoryMovement.findMany({where:{itemId,id:{...(basis?.lastMovementId!=null?{gt:basis.lastMovementId}:{}),...(beforeMovementId!==undefined?{lt:beforeMovementId}:{})}},orderBy:{id:"asc"},select:ledgerSelect});
  const valued=valueFromLedger(basis,ledger,balance);
  const referenceCost=beforeMovementId===undefined?(await referenceCosts(tx,[itemId])).get(itemId)??basis?.unitCost.toFixed(12)??null:null;
  return {...valued,referenceCost};
}
// Lectura agrupada bajo el mismo snapshot del saldo. No se alteran movimientos.
export async function inventoryValuations(tx:Prisma.TransactionClient,items:StockItem[]){
  const result=new Map<number,Pick<ReturnType<typeof valueFromLedger>,"averageCost"|"inventoryValue">&{referenceCost:string|null}>();
  const positive=items.filter(i=>i.balance.gt(0));
  for(let offset=0;offset<items.length;offset+=100){
    const chunk=items.slice(offset,offset+100);
    const refs=await referenceCosts(tx,chunk.map(i=>i.id));
    const bases=await tx.inventoryCostBasis.findMany({where:{itemId:{in:chunk.map(i=>i.id)}},orderBy:[{itemId:"asc"},{id:"desc"}],distinct:["itemId"],select:{itemId:true,unitCost:true}});
    const basisCosts=new Map(bases.map(b=>[b.itemId,b.unitCost.toFixed(12)]));
    for(const item of chunk)result.set(item.id,{...calculateInventoryCost(null,[],item.balance.toFixed(3)),referenceCost:refs.get(item.id)??basisCosts.get(item.id)??null});
  }
  for(let offset=0;offset<positive.length;offset+=100){
    const chunk=positive.slice(offset,offset+100);
    const bases=await tx.inventoryCostBasis.findMany({where:{itemId:{in:chunk.map(i=>i.id)}},orderBy:[{itemId:"asc"},{id:"desc"}],distinct:["itemId"]});
    const byItem=new Map(bases.map(b=>[b.itemId,b]));
    const movements=await tx.inventoryMovement.findMany({where:{OR:chunk.map(i=>{const basis=byItem.get(i.id);return {itemId:i.id,...(basis?.lastMovementId!=null?{id:{gt:basis.lastMovementId}}:{})};})},orderBy:{id:"asc"},select:{...ledgerSelect,itemId:true}});
    const ledgers=new Map<number,LedgerRow[]>();
    for(const row of movements){const list=ledgers.get(row.itemId)??[];list.push(row);ledgers.set(row.itemId,list);}
    for(const item of chunk){const {averageCost,inventoryValue}=valueFromLedger(byItem.get(item.id)??null,ledgers.get(item.id)??[],item.balance);result.set(item.id,{averageCost,inventoryValue,referenceCost:result.get(item.id)?.referenceCost??null});}
  }
  return result;
}
