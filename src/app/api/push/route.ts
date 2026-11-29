import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession, getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readOrderTrackingToken } from "@/lib/orderTracking";
import { canSubscribeToOrder } from "@/lib/customerOrderPushPolicy";
import {
  pushPublicKey,
  removePushSubscription,
  sendDriverPush,
  sendStaffPushToDevice,
  upsertPushSubscription,
  saveCustomerPushConsent,
} from "@/lib/driverPush";

type PushScope = "staff" | "customer";

function resolveScope(request: NextRequest): PushScope {
  return request.nextUrl.searchParams.get("scope") === "staff"
    ? "staff"
    : "customer";
}

export async function GET(request: NextRequest) {
  const scope = resolveScope(request);
  const [staffSession, customerSession] = await Promise.all([
    getStaffSession(),
    getCustomerSession(),
  ]);

  if (scope === "staff" && !staffSession) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const publicKey = pushPublicKey();

  return NextResponse.json({
    configured: Boolean(publicKey),
    publicKey,
    scope,
    user:
      scope === "staff" && staffSession
        ? {
            id: staffSession.userId,
            name: staffSession.name,
            email: staffSession.email,
            roles: staffSession.roles,
          }
        : null,
    customerId:
      scope === "customer"
        ? customerSession?.customerId ?? null
        : null,
    staffSession: scope === "customer" && Boolean(staffSession),
  });
}

export async function POST(request: NextRequest) {
  const scope = resolveScope(request);
  const [staffSession, customerSession] = await Promise.all([
    getStaffSession(),
    getCustomerSession(),
  ]);

  if (scope === "staff" && !staffSession) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const owner =
    scope === "staff"
      ? ({ kind: "staff", userId: staffSession!.userId } as const)
      : ({
          kind: "customer",
          customerId: customerSession?.customerId ?? null,
        } as const);

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || "").trim().toLowerCase();

  if (action === "test" || action === "test-device") {
    if (scope !== "staff" || !staffSession) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const endpoint = String(body?.endpoint || "").trim();
    if (action === "test-device" && !endpoint) return NextResponse.json({ error: "No se encontró la suscripción de este dispositivo." }, { status: 400 });
    const preview = body?.preview;
    if (preview != null && (action !== "test-device" || !staffSession.roles.includes("ADMIN"))) {
      return NextResponse.json({ error: "Sin permisos para probar contenido de campañas." }, { status: 403 });
    }
    const title = preview == null ? "Prueba Push" : String(preview.title ?? "").trim().slice(0, 20);
    const subtitle = preview == null ? "" : String(preview.subtitle ?? "").trim().slice(0, 30);
    const content = preview == null ? "Notificación de prueba de Alentó." : String(preview.body ?? "").trim().slice(0, 240);
    if (!title || !content) return NextResponse.json({ error: "Completa título y mensaje de prueba." }, { status: 400 });
    const image = preview == null ? "" : String(preview.imageUrl ?? "");
    // Solo imágenes cargadas a través del centro Push; la prueba nunca abre el destino comercial.
    if (image && !/^\/api\/notification-images\/[a-zA-Z0-9_-]+$/.test(image)) {
      return NextResponse.json({ error: "Imagen de prueba inválida." }, { status: 400 });
    }
    const message = {
      title,
      body: subtitle ? subtitle + " · " + content : content,
      url: "/notificaciones",
      tag: "alento-push-test",
      ...(image ? { imageUrl: new URL(image, request.nextUrl.origin).toString() } : {}),
    };
    const result = action === "test-device"
      ? await sendStaffPushToDevice(staffSession.userId, endpoint, message)
      : await sendDriverPush({ ...message, driverId: staffSession.userId });

    return NextResponse.json({
      ok: result.ok,
      targeted: result.targeted,
      delivered: result.sent,
      failed: result.failed,
      reason: result.reason ?? null,
    });
  }

  if (action === "unsubscribe") {
    const endpoint = String(body?.endpoint || "").trim();
    if (!endpoint) {
      return NextResponse.json(
        { error: "Suscripción inválida." },
        { status: 400 },
      );
    }

    if (scope === "customer") {
      const stored = await prisma.driverPushSubscription.findUnique({ where: { endpoint }, select: { p256dh: true, auth: true } });
      if (stored && (stored.p256dh !== body?.subscription?.keys?.p256dh || stored.auth !== body?.subscription?.keys?.auth)) return NextResponse.json({ error: "No se pudo verificar el dispositivo." }, { status: 403 });
    }
    await removePushSubscription({ endpoint, owner });
    return NextResponse.json({ ok: true });
  }

  if (action !== "subscribe" && action !== "customer-preferences") {
    return NextResponse.json(
      { error: "Acción inválida." },
      { status: 400 },
    );
  }

  if (!pushPublicKey()) {
    return NextResponse.json(
      { error: "Web Push no está configurado en el servidor." },
      { status: 503 },
    );
  }

  const endpoint = String(body?.subscription?.endpoint || "").trim();
  const p256dh = String(body?.subscription?.keys?.p256dh || "").trim();
  const auth = String(body?.subscription?.keys?.auth || "").trim();

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json(
      { error: "La suscripción del dispositivo está incompleta." },
      { status: 400 },
    );
  }

  if (scope === "customer") {
    const trackingToken = typeof body?.trackingToken === "string" ? body.trackingToken : "";
    let trackingOrder: { id: number; customerId: number | null; status: string } | null = null;
    if (trackingToken) {
      const id = trackingToken.length <= 150 ? readOrderTrackingToken(trackingToken) : null;
      trackingOrder = id ? await prisma.order.findUnique({ where: { id }, select: { id: true, customerId: true, status: true } }) : null;
      if (!trackingOrder?.customerId || !canSubscribeToOrder(trackingOrder.status)) return NextResponse.json({ error: "Este seguimiento no permite activar nuevos avisos." }, { status: 400 });
      if (customerSession && customerSession.customerId !== trackingOrder.customerId) return NextResponse.json({ error: "Este pedido pertenece a otra cuenta." }, { status: 409 });
    }
    const existing = await prisma.driverPushSubscription.findUnique({ where: { endpoint }, include: { orderSubscriptions: { where: { orderId: trackingOrder?.id ?? -1 } } } });
    const matches = existing?.p256dh === p256dh && existing?.auth === auth;
    const ownerId = trackingOrder?.customerId ?? customerSession?.customerId ?? null;
    const compatible = !existing?.customerId || ownerId == null || existing.customerId === ownerId;
    if (action === "customer-preferences") {
      const active = Boolean(matches && compatible && existing?.customerOptIn);
      return NextResponse.json({ active, accountActive: active && Boolean(customerSession && existing?.customerId === customerSession.customerId && (existing?.customerIdentitySource === "ACCOUNT" || (existing?.customerIdentitySource === "LEGACY" && !existing.staffDevice && !existing.staffOptIn && !existing.userId))), orderActive: active && Boolean(trackingOrder && (existing?.orderSubscriptions.some(row => row.customerId === ownerId) || (existing?.customerId === ownerId && (existing?.customerIdentitySource === "ACCOUNT" || (existing?.customerIdentitySource === "LEGACY" && !existing.staffDevice && !existing.staffOptIn && !existing.userId))))), marketingOptIn: active && Boolean(existing?.marketingOptIn && !existing?.staffDevice && !existing?.staffOptIn && !existing?.userId && !staffSession), internalDevice: Boolean(staffSession || (matches && (existing?.staffDevice || existing?.staffOptIn || existing?.userId))) });
    }
    // Clientes antiguos pueden sincronizar sin gesto explícito. No conceder permisos ni cambiar identidad.
    if (body?.explicitConsent !== true) return NextResponse.json({ ok: true, subscription: null });
    if (existing && (!matches || !compatible)) return NextResponse.json({ error: "Este navegador ya está vinculado a otra suscripción o cliente. Usa otro navegador o desactiva los avisos anteriores." }, { status: 409 });
    try {
      const subscription = await saveCustomerPushConsent({
        endpoint, p256dh, auth, userAgent: request.headers.get("user-agent"),
        customerId: ownerId, trackingOrderId: trackingOrder?.id,
        marketingOptIn: typeof body?.marketingOptIn === "boolean" ? body.marketingOptIn : undefined,
        staffDevice: Boolean(staffSession),
      });
      return NextResponse.json({ ok: true, subscription });
    } catch {
      return NextResponse.json({ error: "No fue posible vincular este dispositivo. Actualiza y vuelve a intentar." }, { status: 409 });
    }
  }

  if (action !== "subscribe") return NextResponse.json({ error: "Acción inválida." }, { status: 400 });
  const subscription = await upsertPushSubscription({ owner, endpoint, p256dh, auth, userAgent: request.headers.get("user-agent") });
  return NextResponse.json({ ok: true, subscription });
}
