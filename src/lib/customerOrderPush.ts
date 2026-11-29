import type { FulfillmentType, OrderStatus } from "@/lib/orderWorkflow";
import { createOrderTrackingToken } from "@/lib/orderTracking";
import { sendCustomerPushToCustomer, type DriverPushResult } from "@/lib/driverPush";
import { prisma } from "@/lib/prisma";
import { customerOrderMilestone } from "@/lib/customerOrderPushPolicy";

function statusMessage(
  status: OrderStatus,
  fulfillmentType: FulfillmentType,
) {
  if (status === "PREPARING") {
    return "Tu pedido ya está en preparación 🍕";
  }
  if (status === "PREPARED") {
    return "Tu pedido está en el horno 🔥";
  }
  if (status === "READY") {
    return fulfillmentType === "DELIVERY"
      ? "Tu pedido está listo y pronto saldrá a domicilio."
      : "Tu pedido está listo para recoger.";
  }
  if (status === "OUT_FOR_DELIVERY") {
    return "Tu pedido va en camino 🛵";
  }
  if (status === "ARRIVED") {
    return "Tu repartidor ya llegó al punto de entrega.";
  }
  if (status === "DELIVERED") {
    return "Tu pedido fue entregado. ¡Gracias por elegir Alentó!";
  }
  if (status === "COMPLETED") {
    return "Tu pedido quedó finalizado. ¡Gracias por elegir Alentó!";
  }
  if (status === "CANCELED") {
    return "Tu pedido fue cancelado.";
  }
  if (status === "CONFIRMED") {
    return "Recibimos tu pedido y ya quedó confirmado.";
  }
  return "Tenemos una actualización de tu pedido.";
}

type OrderPushInput = {
  customerId: number;
  orderId: number;
  orderCode: string;
  status: OrderStatus;
  fulfillmentType: FulfillmentType;
};

function skipped(reason: string): DriverPushResult {
  return { ok: true, targeted: 0, sent: 0, failed: 0, skipped: 1, reason };
}

async function sendMilestone(input: OrderPushInput, milestone: string, body: string, kind: string) {
  const order = await prisma.order.findUnique({ where: { id: input.orderId }, select: { customerId: true, status: true, source: true, sequenceNumber: true } });
  if (!order || order.customerId !== input.customerId || order.status !== input.status) return skipped("Estado o cliente del pedido cambió.");
  // Reservar una sola vez, incluso si no hay suscripciones. No hay envío retroactivo.
  const claimed = await prisma.orderPushEvent.createMany({ data: [{ orderId: input.orderId, milestone }], skipDuplicates: true });
  if (!claimed.count) return skipped("Hito ya procesado.");
  let url = "/";
  try { url = `/seguimiento/${createOrderTrackingToken(input.orderId)}`; } catch {}
  const code = `${order.source}-${String(order.sequenceNumber ?? input.orderId).padStart(4,"0")}`;
  return sendCustomerPushToCustomer(input.customerId, {
    title: `Pedido ${code}`, body, url,
    tag: `alento-order-${input.orderId}-${milestone.toLowerCase()}`,
    kind, orderId: input.orderId,
    requireInteraction: input.status === "OUT_FOR_DELIVERY" || input.status === "ARRIVED",
  });
}

export async function sendCustomerOrderStatusPush(input: OrderPushInput) {
  const milestone = customerOrderMilestone(input.status, input.fulfillmentType);
  return milestone ? sendMilestone(input, milestone, statusMessage(input.status, input.fulfillmentType), "CUSTOMER_ORDER_STATUS") : skipped("Estado interno sin aviso.");
}

export async function sendCustomerOrderCreatedPush(input: OrderPushInput) {
  const milestone = customerOrderMilestone(input.status, input.fulfillmentType) ?? "CONFIRMED";
  const body = input.status === "READY" && input.fulfillmentType !== "DELIVERY" ? statusMessage(input.status, input.fulfillmentType) : "Recibimos tu pedido. ¡Gracias por elegir Alentó!";
  return sendMilestone(input, milestone, body, "CUSTOMER_ORDER_CREATED");
}
