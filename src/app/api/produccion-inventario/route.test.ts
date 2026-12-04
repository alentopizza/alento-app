import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks=vi.hoisted(()=>({session:vi.fn(),recipes:vi.fn(),batches:vi.fn(),items:vi.fn(),transaction:vi.fn(),valuation:vi.fn()}));
vi.mock("@/lib/prisma",()=>({prisma:{
  $transaction:mocks.transaction,
  inventoryProductionRecipe:{findMany:mocks.recipes},
  inventoryProductionBatch:{findMany:mocks.batches},
  inventoryItem:{findMany:mocks.items},
}}));
vi.mock("@/lib/auth",()=>({requireStaffSession:mocks.session}));
vi.mock("@/lib/auditLog",()=>({staffAuditActor:vi.fn(),writeAuditLog:vi.fn()}));
vi.mock("@/lib/observability",()=>({reportOperationalIncident:vi.fn()}));
vi.mock("@/lib/inventoryValuation",()=>({inventoryValuation:mocks.valuation}));
import { GET, POST } from "./route";
import { INPUT_SLOTS, OUTPUTS } from "@/lib/inventoryProductionPolicy";

const row={itemId:1,name:"Harina",unit:"g",quantity:"1000",balance:"5000",cost:"3000",averageCost:"3",recipeUnit:"g",recipeQuantity:1000,gramsPerLiter:null};
const output={itemId:2,name:"Masa",unit:"unidad",quantity:"5",balance:"0",cost:"3000",averageCost:null,weight:190};
const batch={id:71,kind:"DOUGH",createdAt:new Date("2026-12-01T12:00:00Z"),actorName:"Cocina",totalCost:"3000",snapshot:{inputs:[row],outputs:[output]},doughPreparationId:9,reversedAt:null,reversalReason:null};
function request(id?:string){return new NextRequest("http://localhost/api/produccion-inventario"+(id===undefined?"":"?batchId="+id));}
describe("consulta de lotes de producción",()=>{
  beforeEach(()=>{
    mocks.session.mockReset().mockResolvedValue({roles:["ADMIN"]});
    mocks.recipes.mockReset().mockResolvedValue([]);
    mocks.batches.mockReset().mockResolvedValue([batch]);
    mocks.items.mockReset().mockResolvedValue([]);
  });
  it("consulta los últimos 50 lotes en orden descendente",async()=>{
    const res=await GET(request());
    expect(res.status).toBe(200);
    expect(mocks.batches).toHaveBeenCalledWith(expect.objectContaining({where:{},take:50,orderBy:{id:"desc"}}));
    expect((await res.json()).batches[0].totalCost).toBe("3000");
  });
  it("consulta un lote por ID aunque no esté entre los últimos 50",async()=>{
    const res=await GET(request("71"));
    expect(res.status).toBe(200);
    expect(mocks.batches).toHaveBeenCalledWith(expect.objectContaining({where:{id:71},take:1,orderBy:{id:"desc"}}));
    expect((await res.json()).batches[0].id).toBe(71);
  });
  it("devuelve 404 para un lote inexistente y 400 para ID inválido",async()=>{
    mocks.batches.mockResolvedValue([]);
    expect((await GET(request("71"))).status).toBe(404);
    mocks.batches.mockClear();
    expect((await GET(request("0"))).status).toBe(400);
    expect(mocks.batches).not.toHaveBeenCalled();
  });
  it("mantiene costos y equivalencias financieras fuera de la respuesta de Cocina",async()=>{
    mocks.session.mockResolvedValue({roles:["KITCHEN"]});
    const res=await GET(request("71"));
    expect(res.status).toBe(200);
    const data=await res.json();
    expect(data.admin).toBe(false);
    expect(data.items).toEqual([]);
    expect(mocks.items).not.toHaveBeenCalled();
    expect(data.batches[0]).not.toHaveProperty("totalCost");
    expect(data.batches[0].snapshot.inputs).toEqual([{itemId:1,name:"Harina",unit:"g",quantity:"1000",balance:"5000"}]);
    expect(data.batches[0].snapshot.outputs).toEqual([{itemId:2,name:"Masa",unit:"unidad",quantity:"5",balance:"0"}]);
  });
  it("rechaza usuarios sin permiso antes de consultar datos",async()=>{
    mocks.session.mockRejectedValue(new Error("FORBIDDEN"));
    expect((await GET(request())).status).toBe(403);
    expect(mocks.session).toHaveBeenCalledWith(["ADMIN","KITCHEN"]);
    expect(mocks.batches).not.toHaveBeenCalled();
  });
});

describe("producción con faltantes contables",()=>{
 it("permite revisar y registrar ADN con insumos en cero y resultado negativo, sin inventar costo",async()=>{
  mocks.session.mockResolvedValue({roles:["ADMIN"],userId:1,name:"Admin"});
  const inputs=INPUT_SLOTS.ADN.map((s,i)=>({key:s.key,itemId:i+1,recipeUnit:s.unit}));
  const outputs=OUTPUTS.ADN.map((s,i)=>({key:s.key,itemId:100+i}));
  const items=[...INPUT_SLOTS.ADN.map((s,i)=>({id:i+1,name:s.label,unit:s.unit,category:"Ingredientes",balance:new Prisma.Decimal(i===0?0:100000),gramsPerLiter:null})),...OUTPUTS.ADN.map((s,i)=>({id:100+i,name:s.name,unit:s.unit,category:"Preparaciones",balance:new Prisma.Decimal(-100)}))];
  const update=vi.fn(async({where,data})=>{const item=items.find(i=>i.id===where.id)!;item.balance=item.balance.plus(data.balance.increment);return item;});
  const create=vi.fn(async({data})=>({id:1,...data}));
  const tx={$executeRaw:vi.fn(),$queryRaw:vi.fn(),inventoryProductionRecipe:{findUnique:vi.fn().mockResolvedValue({revision:1,config:{inputs,outputs}})},inventoryItem:{findMany:vi.fn().mockResolvedValue(items),update},inventoryProductionBatch:{findUnique:vi.fn().mockResolvedValue(null),create},inventoryMovement:{create:vi.fn(async({data})=>({id:2,...data}))}};
  mocks.transaction.mockImplementation(async cb=>cb(tx));
  mocks.valuation.mockImplementation(async (_tx,id)=>({averageCost:id===1?null:"1.000000000000",referenceCost:null,lastMovementId:null,basisId:null}));
  const payload={kind:"ADN",scale:"1",yieldGrams:"1000"};
  const send=(body:Record<string,unknown>)=>POST(new NextRequest("http://localhost/api/produccion-inventario",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}));
  const review=await send({action:"PREVIEW",...payload});
  expect(review.status).toBe(200);
  const plan=await review.json();
  expect(plan.completeCost).toBe(false);
  expect(plan.inputs[0].cost).toBeNull();
  mocks.valuation.mockImplementation(async (_tx,id)=>({averageCost:id===1?null:"1.000000000000",referenceCost:"1.000000000000",lastMovementId:null,basisId:null}));
  const costedReview=await send({action:"PREVIEW",...payload});
  expect(costedReview.status).toBe(200);
  const costedPlan=await costedReview.json();
  expect(costedPlan.completeCost).toBe(true);
  expect(costedPlan.inputs[0].cost).not.toBeNull();
  mocks.valuation.mockImplementation(async (_tx,id)=>({averageCost:id===1?null:"1.000000000000",referenceCost:null,lastMovementId:null,basisId:null}));
  const post={action:"POST",...payload,requestKey:"production-test-0001",previewHash:plan.previewHash,confirmed:true};
  expect((await send(post)).status).toBe(400);
  expect(create).not.toHaveBeenCalled();
  expect((await send({...post,acceptUnknownCost:true})).status).toBe(200);
  expect(items[0].balance.lt(0)).toBe(true);
  expect(items.find(i=>i.id===100)?.balance.toNumber()).toBe(900);
  expect(create).toHaveBeenCalledTimes(1);
  expect(tx.inventoryMovement.create).toHaveBeenCalledTimes(inputs.length+outputs.length);
 });
});
