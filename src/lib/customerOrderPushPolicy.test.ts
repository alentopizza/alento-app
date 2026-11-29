import { describe, it, expect } from "vitest";
import { customerOrderMilestone, canSubscribeToOrder } from "./customerOrderPushPolicy";
describe("avisos del pedido", () => {
  it("solo avisa hitos útiles de domicilio", () => {
    for (const status of ["CONFIRMED","PREPARING","OUT_FOR_DELIVERY","ARRIVED","DELIVERED","CANCELED"] as const) expect(customerOrderMilestone(status,"DELIVERY")).toBe(status);
    for (const status of ["DRAFT","PREPARED","READY","COMPLETED"] as const) expect(customerOrderMilestone(status,"DELIVERY")).toBeNull();
  });
  it("avisa listo para recoger, no hitos de reparto", () => {
    expect(customerOrderMilestone("READY","PICKUP")).toBe("READY");
    expect(customerOrderMilestone("OUT_FOR_DELIVERY","PICKUP")).toBeNull();
    expect(customerOrderMilestone("COMPLETED","STORE")).toBeNull();
  });
  it("no activa seguimiento nuevo en pedidos terminados", () => {
    for (const status of ["CANCELED","DELIVERED","COMPLETED"]) expect(canSubscribeToOrder(status)).toBe(false);
    expect(canSubscribeToOrder("PREPARING")).toBe(true);
  });
});
