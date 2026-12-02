import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks=vi.hoisted(()=>({session:vi.fn(),recipes:vi.fn(),batches:vi.fn(),items:vi.fn()}));
vi.mock("@/lib/prisma",()=>({prisma:{
  inventoryProductionRecipe:{findMany:mocks.recipes},
  inventoryProductionBatch:{findMany:mocks.batches},
  inventoryItem:{findMany:mocks.items},
}}));
vi.mock("@/lib/auth",()=>({requireStaffSession:mocks.session}));
vi.mock("@/lib/auditLog",()=>({staffAuditActor:vi.fn(),writeAuditLog:vi.fn()}));
vi.mock("@/lib/observability",()=>({reportOperationalIncident:vi.fn()}));
vi.mock("@/lib/inventoryValuation",()=>({inventoryValuation:vi.fn()}));
import { GET } from "./route";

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
