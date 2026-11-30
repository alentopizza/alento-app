import { describe, expect, it } from "vitest";
import { customerCommercialSegment, customerFrequencyDays } from "./customerCommercialSegment";
describe("segmento comercial",()=>{
  const now=Date.parse("2026-11-29T12:00:00Z");
  const ago=(days:number)=>new Date(now-days*86400000);
  it("mantiene las reglas vigentes y prioriza recuperación",()=>{
    expect(customerCommercialSegment({purchaseCount:0,lastOrderAt:null,frequencyDays:null},now)).toBe("Sin compras");
    expect(customerCommercialSegment({purchaseCount:1,lastOrderAt:ago(100),frequencyDays:null},now)).toBe("Nuevo");
    expect(customerCommercialSegment({purchaseCount:2,lastOrderAt:ago(21),frequencyDays:5},now)).toBe("Activo");
    expect(customerCommercialSegment({purchaseCount:4,lastOrderAt:ago(22),frequencyDays:5},now)).toBe("Por recuperar");
    expect(customerCommercialSegment({purchaseCount:4,lastOrderAt:ago(2),frequencyDays:5},now)).toBe("Frecuente");
    expect(customerFrequencyDays(3,ago(20),ago(0))).toBe(10);
  });
});
