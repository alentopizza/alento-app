import { describe, expect, it } from "vitest";
import { calculateInventoryCost as c, parseInitialCost as p, type CostMovement } from "./inventoryCostPolicy";
const m=(kind:string,quantity:string,balanceAfter:string,purchaseAmount:string|null=null,orderId:number|null=null):CostMovement=>({kind,quantity,balanceAfter,purchaseAmount,orderId});
const basis={balance:"7",unitCost:"5000"};
describe("valoración de existencias",()=>{
  it("valora el saldo inicial y pondera compras",()=>{
    expect(c(basis,[],"7")).toEqual({averageCost:"5000.000000000000",inventoryValue:"35000.00"});
    expect(c(basis,[m("PURCHASE","5","12","30000")],"12")).toEqual({averageCost:"5416.666666666667",inventoryValue:"65000.00"});
    expect(c(null,[m("PURCHASE","3","3","15000")],"3").inventoryValue).toBe("15000.00");
    expect(c(null,[m("PURCHASE","1000000000","1000000000","1")],"1000000000")).toEqual({averageCost:"0.000000001000",inventoryValue:"1.00"});
  });
  it("descuenta al costo y reintegra al costo de la salida identificada",()=>{
    expect(c(basis,[m("SALE","-1","6",null,1)],"6").inventoryValue).toBe("30000.00");
    expect(c(basis,[m("SALE","-1","6",null,1),m("PURCHASE","6","12","36000"),m("SALE_RETURN","1","13",null,1)],"13").inventoryValue).toBe("71000.00");
  });
  it("no inventa costo de cantidades sin evidencia",()=>{
    expect(c(basis,[m("COUNT","1","8")],"8").inventoryValue).toBeNull();
    expect(c(null,[m("COUNT","8","8"),m("SALE","-1","7",null,1),m("PURCHASE","5","12","30000")],"12").inventoryValue).toBeNull();
    expect(c(basis,[m("SALE_RETURN","1","8",null,3)],"8").inventoryValue).toBeNull();
    expect(c(basis,[],"8").inventoryValue).toBeNull();
  });
  it("trata faltantes, saldo cero y unidades de peso",()=>{
    expect(c(basis,[m("SALE","-8","-1",null,1)],"-1").inventoryValue).toBeNull();
    expect(c(basis,[m("SALE","-8","-1",null,1),m("PURCHASE","3","2","18000")],"2").inventoryValue).toBe("12000.00");
    expect(c(basis,[m("OUT","-7","0")],"0").inventoryValue).toBe("0.00");
    expect(c({balance:"2000",unitCost:"2.5"},[m("OUT","-250","1750")],"1750").inventoryValue).toBe("4375.00");
  });
  it("transfiere costos de producción y restaura la valoración previa al revertir",()=>{
    expect(c({balance:"12500",unitCost:"2.96"},[{...m("PRODUCTION_OUT","-5000","7500"),productionAmount:"14800"}],"7500").inventoryValue).toBe("22200.00");
    expect(c(null,[{...m("PRODUCTION_IN","6000","6000"),productionAmount:"36000"}],"6000").averageCost).toBe("6.000000000000");
    expect(c({balance:"1000",unitCost:"5"},[{...m("PRODUCTION_IN","1000","2000"),productionAmount:"7000"}],"2000").inventoryValue).toBe("12000.00");
    expect(c({balance:"1000",unitCost:"5"},[{...m("PRODUCTION_IN","1000","2000"),productionAmount:"7000"},{...m("PRODUCTION_REVERSAL","-1000","1000"),productionRestoreCost:"5.000000000000"}],"1000").inventoryValue).toBe("5000.00");
    expect(c({balance:"12500",unitCost:"2.96"},[{...m("PRODUCTION_OUT","-12500","0"),productionAmount:"37000"},{...m("PRODUCTION_REVERSAL","12500","12500"),productionRestoreCost:"2.960000000000"}],"12500").inventoryValue).toBe("37000.00");
    expect(c({balance:"1000",unitCost:"5"},[{...m("PRODUCTION_IN","1000","2000"),productionAmount:null}],"2000").inventoryValue).toBeNull();
    expect(c(null,[{...m("PRODUCTION_IN","1000","1000"),productionAmount:null}],"1000").inventoryValue).toBeNull();
  });
  it("valida costo positivo y precisión",()=>{
    expect(p("0.00000001")).toBe("0.00000001");
    for(const value of ["0","-1","1e4","0.000000001","10000000000",""])expect(()=>p(value)).toThrow();
  });
});

describe("anulación de inventario",()=>{
 it("restaura el costo anterior de una compra a precio diferente",()=>{
  expect(c(basis,[m("PURCHASE","5","12","30000"),{...m("MANUAL_REVERSAL","-5","7"),productionRestoreCost:"5000.000000000000"}],"7")).toEqual(c(basis,[],"7"));
 });
 it("restaura una salida manual que agotó el saldo",()=>{
  expect(c(basis,[m("OUT","-7","0"),{...m("MANUAL_REVERSAL","7","7"),productionRestoreCost:"5000.000000000000"}],"7")).toEqual(c(basis,[],"7"));
 });
 it("no inventa valor previo y distingue saldo cero",()=>{
  expect(c(null,[m("COUNT","5","5"),m("PURCHASE","1","6","5000"),{...m("MANUAL_REVERSAL","-1","5"),productionRestoreCost:null}],"5").inventoryValue).toBeNull();
  expect(c(null,[m("PURCHASE","1","1","5000"),{...m("MANUAL_REVERSAL","-1","0"),productionRestoreCost:null}],"0").inventoryValue).toBe("0.00");
 });
});

 describe("saldo inicial con costo propio",()=>{
  it("pondera existencias anteriores sin compra",()=>{
   expect(c(null,[m("PURCHASE","500","500","13300"),{...m("INITIAL","300","800"),initialUnitCost:"26.6"}],"800").inventoryValue).toBe("21280.00");
   expect(c(basis,[{...m("INITIAL","3","10"),initialUnitCost:"7000"}],"10").averageCost).toBe("5600.000000000000");
   expect(c(null,[{...m("INITIAL","2","2"),initialUnitCost:"0.005"}],"2").inventoryValue).toBe("0.01");
   expect(c(null,[m("COUNT","5","5"),{...m("INITIAL","2","7"),initialUnitCost:"10"}],"7").inventoryValue).toBeNull();
  });
 });
