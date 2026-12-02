import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks=vi.hoisted(()=>{
  const lock=vi.fn(),find=vi.fn(),remove=vi.fn(),audit=vi.fn(),session=vi.fn();
  const tx={$queryRaw:lock,doughPreparation:{findUnique:find,delete:remove}};
  const transaction=vi.fn(async (fn:(client:typeof tx)=>Promise<unknown>)=>fn(tx));
  return {lock,find,remove,audit,session,tx,transaction};
});
vi.mock("@/lib/prisma",()=>({prisma:{$transaction:mocks.transaction}}));
vi.mock("@/lib/auth",()=>({requireStaffSession:mocks.session}));
vi.mock("@/lib/auditLog",()=>({staffAuditActor:vi.fn(()=>({type:"STAFF"})),writeAuditLog:mocks.audit}));
vi.mock("@/lib/observability",()=>({reportOperationalIncident:vi.fn()}));
import { DELETE } from "./route";

function request(id="7",confirmed=true){
  return new NextRequest("http://localhost/api/dough-preparations?id="+id,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirmed})});
}
describe("eliminación de borradores de masa",()=>{
  beforeEach(()=>{
    mocks.transaction.mockClear();
    mocks.session.mockReset().mockResolvedValue({userId:1,name:"Cocina",email:"test@example.invalid"});
    mocks.find.mockReset().mockResolvedValue({id:7,productionBatch:null});
    mocks.lock.mockReset().mockResolvedValue([{id:7}]);
    mocks.remove.mockReset().mockResolvedValue({id:7});
    mocks.audit.mockReset().mockResolvedValue({});
  });
  it("elimina solo el borrador con auditoría dentro de la transacción",async()=>{
    expect((await DELETE(request())).status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledWith({where:{id:7}});
    expect(mocks.audit).toHaveBeenCalledWith(mocks.tx,expect.objectContaining({action:"DOUGH_DRAFT_DELETED",entityId:7}));
    expect(mocks.lock.mock.invocationCallOrder[0]).toBeLessThan(mocks.find.mock.invocationCallOrder[0]);
    expect(mocks.find.mock.invocationCallOrder[0]).toBeLessThan(mocks.remove.mock.invocationCallOrder[0]);
  });
  it("protege cualquier preparación contabilizada, incluso si el lote fue revertido",async()=>{
    for(const reversedAt of [null,new Date()]){
      mocks.find.mockResolvedValue({id:7,productionBatch:{id:2,reversedAt}});
      expect((await DELETE(request())).status).toBe(409);
    }
    expect(mocks.remove).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("rechaza referencias inexistentes, inválidas o sin confirmación",async()=>{
    mocks.find.mockResolvedValue(null);
    expect((await DELETE(request())).status).toBe(404);
    expect((await DELETE(request("0"))).status).toBe(400);
    expect((await DELETE(request("7",false))).status).toBe(400);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("conserva los permisos de ADMIN/KITCHEN",async()=>{
    mocks.session.mockRejectedValue(new Error("FORBIDDEN"));
    expect((await DELETE(request())).status).toBe(403);
    expect(mocks.session).toHaveBeenCalledWith(["ADMIN","KITCHEN"]);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
