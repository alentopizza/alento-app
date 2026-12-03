import { describe, expect, it } from "vitest";
import { TRACE_PAGE_SIZE, traceDate, traceFilters } from "./inventoryTracePolicy";

describe("filtros de ficha de trazabilidad",()=>{
  it("interpreta las fechas en horario de Bogotá y el final como límite exclusivo",()=>{
    const filters=traceFilters(new URLSearchParams("from=2026-12-01&to=2026-12-01"));
    expect(filters.from?.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(filters.until?.toISOString()).toBe("2026-12-02T05:00:00.000Z");
  });
  it("permite consultar todo el historial con paginación",()=>{
    const filters=traceFilters(new URLSearchParams("view=PURCHASES&page=2"));
    expect(filters).toMatchObject({view:"PURCHASES",page:2});
    expect(filters.from).toBeUndefined();
    expect(filters.until).toBeUndefined();
    expect(TRACE_PAGE_SIZE).toBe(25);
  });
  it("rechaza fechas inexistentes y rangos invertidos",()=>{
    expect(()=>traceDate("2026-02-30")).toThrow();
    expect(()=>traceDate("01/12/2026")).toThrow();
    expect(()=>traceFilters(new URLSearchParams("from=2026-12-02&to=2026-12-01"))).toThrow();
  });
  it("rechaza páginas, vistas y movimientos inválidos",()=>{
    for(const query of ["page=0","page=-1","page=1.5","page=1000001","view=OTHER","view=SALES","kind=OTHER"]){
      expect(()=>traceFilters(new URLSearchParams(query))).toThrow();
    }
    expect(traceFilters(new URLSearchParams("kind=SALE_RETURN")).kind).toBe("SALE_RETURN");
    for(const kind of ["PRODUCTION_IN","PRODUCTION_OUT","PRODUCTION_REVERSAL","MANUAL_REVERSAL"])expect(traceFilters(new URLSearchParams("kind="+kind)).kind).toBe(kind);
  });
});
