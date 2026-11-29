export type CreatedOrder = {
  id: number;
  code: string;
  status: string;
  fulfillmentType: "DELIVERY" | "PICKUP" | "STORE";
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  scheduledFor?: string | null;
};

export type PosCheckoutState =
  | { phase: "draft" }
  | { phase: "payment" }
  | { phase: "created"; order: CreatedOrder };

type PosCheckoutAction =
  | { type: "open" }
  | { type: "close" }
  | { type: "created"; order: CreatedOrder }
  | { type: "new" };

export const initialPosCheckoutState: PosCheckoutState = { phase: "draft" };

// La confirmación no depende del carrito ni del cliente que se limpian al crear.
export function posCheckoutReducer(state: PosCheckoutState, action: PosCheckoutAction): PosCheckoutState {
  switch (action.type) {
    case "open":
      return state.phase === "draft" ? { phase: "payment" } : state;
    case "close":
      return state.phase === "payment" ? { phase: "draft" } : state;
    case "created":
      return state.phase === "payment" ? { phase: "created", order: action.order } : state;
    case "new":
      return state.phase === "created" ? initialPosCheckoutState : state;
  }
}
