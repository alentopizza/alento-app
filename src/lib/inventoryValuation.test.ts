import { describe,it,expect,vi } from "vitest";
import { Prisma } from "@prisma/client";
import { inventoryValuation,inventoryValuations } from "./inventoryValuation";
const d=(n:string)=>new Prisma.Decimal(n);
const basis={id:9,itemId:1,lastMovementId:2,balance:d("7"),unitCost:d("5000"),createdAt:new Date("2026-01-01")};
const ledger=[
 {id:3,itemId:1,kind:"SALE",quantity:d("-1"),balanceAfter:d("6"),orderId:10,productionCost:null,productionRestoreCost:null,purchase:null},
 {id:4,itemId:1,kind:"PURCHASE",quantity:d("4"),balanceAfter:d("10"),orderId:null,productionCost:null,productionRestoreCost:null,purchase:{amount:d("24000")}},
 {id:5,itemId:2,kind:"COUNT",quantity:d("3"),balanceAfter:d("3"),orderId:null,productionCost:null,productionRestoreCost:null,purchase:null},
];
describe("valoración agrupada",()=>{
 it("reutiliza las reglas de ficha individual con base de costo y movimientos posteriores",async()=>{
  const findBases=vi.fn(async()=>[basis]),findMovements=vi.fn(async()=>ledger);
  const tx={inventoryCostBasis:{findMany:findBases,findFirst:vi.fn(async()=>basis)},inventoryMovement:{findMany:findMovements}} as unknown as Prisma.TransactionClient;
  const values=await inventoryValuations(tx,[{id:1,balance:d("10")},{id:2,balance:d("3")},{id:3,balance:d("0")},{id:4,balance:d("-1")}]);
  expect(findBases).toHaveBeenCalledTimes(1);
  expect(findMovements).toHaveBeenCalledWith(expect.objectContaining({where:{OR:[{itemId:1,id:{gt:2}},{itemId:2}]}}));
  expect(values.get(1)).toEqual({averageCost:"5400.000000000000",inventoryValue:"54000.00"});
  expect(values.get(2)).toEqual({averageCost:null,inventoryValue:null});
  expect(values.get(3)).toEqual({averageCost:null,inventoryValue:"0.00"});
  expect(values.get(4)).toEqual({averageCost:null,inventoryValue:null});
  const individual={inventoryCostBasis:{findFirst:vi.fn(async()=>basis)},inventoryMovement:{findMany:vi.fn(async()=>ledger.filter(r=>r.itemId===1))}} as unknown as Prisma.TransactionClient;
  const single=await inventoryValuation(individual,1,d("10"));
  expect(values.get(1)).toEqual({averageCost:single.averageCost,inventoryValue:single.inventoryValue});
 });
});
