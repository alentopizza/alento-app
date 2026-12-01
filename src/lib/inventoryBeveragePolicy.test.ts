import {describe,it,expect} from "vitest";
import {beverageTotals,beverageDeltas,cancellationReturnsStock,preserveDispatchedConsumption} from "./inventoryBeveragePolicy";

const drink = (productId:number,quantity:number) => ({productId,quantity,configuration:{kind:"STANDARD",productId}});
const combo = {productId:99,quantity:3,configuration:{kind:"COMBO",groups:[{selections:[{productId:1,quantity:2},{productId:2,quantity:1}]}]}};
describe("piloto de bebidas",()=>{
  it("suma ventas directas y cantidades de combos multiplicadas por líneas",()=>{
    expect(beverageTotals([drink(1,2),combo,drink(3,5)],{"1":10,"2":20})).toEqual({"10":8,"20":3});
  });
  it("no interpreta nombres ni sabores de pizza y usa el ID persistido",()=>{
    expect(beverageTotals([{productId:null,quantity:1,configuration:{kind:"STANDARD",productId:1}},{productId:1,quantity:4,configuration:{kind:"PIZZA"}}],{"1":10})).toEqual({"10":1});
  });
  it("reintentos no duplican; edición y cancelación aplican solo diferencia",()=>{
    expect(beverageDeltas({"10":8,"20":3},{"10":8,"20":3})).toEqual([]);
    expect(beverageDeltas({"10":8,"20":3},{"10":7,"30":2})).toEqual([{itemId:10,delta:1},{itemId:20,delta:3},{itemId:30,delta:-2}]);
    expect(beverageDeltas({"10":2},{})).toEqual([{itemId:10,delta:2}]);
  });
  it("una edición después del despacho conserva unidades no devueltas",()=>{
    expect(preserveDispatchedConsumption({"10":3,"20":1},{"10":2,"30":4})).toEqual({"10":3,"20":1,"30":4});
  });
  it("no reintegra automáticamente después de despacho",()=>{
    expect(cancellationReturnsStock("READY")).toBe(true);
    expect(cancellationReturnsStock("OUT_FOR_DELIVERY")).toBe(false);
    expect(cancellationReturnsStock("DELIVERED")).toBe(false);
  });
});
