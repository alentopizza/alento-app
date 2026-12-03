import {describe,it,expect} from "vitest";
import {voidBlock,type VoidCandidate} from "./inventoryVoidPolicy";
const now=new Date("2026-12-03T02:30:00Z"),session={id:1,openedAt:new Date("2026-12-02T18:00:00Z")};
const m:VoidCandidate={id:5,kind:"PURCHASE",note:"Recepción de compra",createdAt:new Date("2026-12-03T02:15:00Z"),voidedAt:null,orderId:null,productionBatchId:null,reversalOfId:null};
describe("anulación manual",()=>{
 it("acepta el mismo día de Bogotá en sesión abierta",()=>expect(voidBlock(m,5,session,now,null)).toBeNull());
 it("rechaza caja cerrada, anterior apertura, otro día, futuro y movimientos posteriores",()=>{
 expect(voidBlock(m,5,null,now,null)).not.toBeNull();
 expect(voidBlock(m,5,{...session,openedAt:now},now,null)).not.toBeNull();
 expect(voidBlock({...m,createdAt:new Date("2026-12-02T04:59:00Z")},5,session,now,null)).not.toBeNull();
 expect(voidBlock(m,6,session,now,null)).not.toBeNull();
 expect(voidBlock({...m,createdAt:new Date("2026-12-03T02:31:00Z")},5,session,now,null)).not.toBeNull();
 });
 it("protege operaciones automáticas y valoración",()=>{
 for(const kind of ["SALE","SALE_RETURN","PRODUCTION_IN","PRODUCTION_OUT","MANUAL_REVERSAL"])expect(voidBlock({...m,kind},5,session,now,null)).not.toBeNull();
 expect(voidBlock({...m,kind:"COUNT",note:"Conteo inicial para activar descuento automático"},5,session,now,null)).not.toBeNull();
 expect(voidBlock({...m,voidedAt:now},5,session,now,null)).not.toBeNull();
 expect(voidBlock(m,5,session,now,{lastMovementId:5,createdAt:now})).not.toBeNull();
 });
});
