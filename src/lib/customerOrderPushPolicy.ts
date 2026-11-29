import type { FulfillmentType, OrderStatus } from "./orderWorkflow";

export function customerOrderMilestone(status: OrderStatus, fulfillment: FulfillmentType): string | null {
  if (status === "CONFIRMED" || status === "PREPARING" || status === "CANCELED") return status;
  if (status === "READY" && fulfillment !== "DELIVERY") return status;
  if (fulfillment === "DELIVERY" && ["OUT_FOR_DELIVERY", "ARRIVED", "DELIVERED"].includes(status)) return status;
  return null;
}

export function canSubscribeToOrder(status: string) {
  return !["DELIVERED", "COMPLETED", "CANCELED"].includes(status);
}
