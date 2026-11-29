import { describe, expect, it } from "vitest";
import { initialPosCheckoutState, posCheckoutReducer, type CreatedOrder } from "./posCheckoutState";

const order: CreatedOrder = {
  id: 42, code: "POS-0042", status: "CONFIRMED", fulfillmentType: "DELIVERY",
  subtotal: 30000, deliveryFee: 5000, discount: 0, total: 35000,
  scheduledFor: "2026-11-29T20:00:00.000Z",
};

describe("ciclo de checkout POS", () => {
  it("puede abrir el pago, volver al borrador y reabrirlo", () => {
    const payment = posCheckoutReducer(initialPosCheckoutState, { type: "open" });
    expect(payment.phase).toBe("payment");
    const draft = posCheckoutReducer(payment, { type: "close" });
    expect(draft.phase).toBe("draft");
    expect(posCheckoutReducer(draft, { type: "open" }).phase).toBe("payment");
  });

  it("reemplaza el pago por la confirmación con los datos reales del pedido", () => {
    const payment = posCheckoutReducer(initialPosCheckoutState, { type: "open" });
    const confirmed = posCheckoutReducer(payment, { type: "created", order });
    expect(confirmed).toEqual({ phase: "created", order });
    // El cierre o una reapertura accidental del pago no borra la confirmación.
    expect(posCheckoutReducer(confirmed, { type: "close" })).toBe(confirmed);
    expect(posCheckoutReducer(confirmed, { type: "open" })).toBe(confirmed);
    expect(posCheckoutReducer(confirmed, { type: "created", order: { ...order, id: 43 } })).toBe(confirmed);
  });

  it("solo Nuevo pedido descarta la confirmación y permite iniciar otra venta", () => {
    const payment = posCheckoutReducer(initialPosCheckoutState, { type: "open" });
    const confirmed = posCheckoutReducer(payment, { type: "created", order });
    const next = posCheckoutReducer(confirmed, { type: "new" });
    expect(next).toEqual(initialPosCheckoutState);
    expect(posCheckoutReducer(next, { type: "open" }).phase).toBe("payment");
  });
});
