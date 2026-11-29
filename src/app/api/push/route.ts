import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession, getStaffSession } from "@/lib/auth";
import {
  pushPublicKey,
  removePushSubscription,
  sendDriverPush,
  sendStaffPushToDevice,
  upsertPushSubscription,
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

    await removePushSubscription({ endpoint, owner });
    return NextResponse.json({ ok: true });
  }

  if (action !== "subscribe") {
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

  const subscription = await upsertPushSubscription({
    owner,
    endpoint,
    p256dh,
    auth,
    userAgent: request.headers.get("user-agent"),
    // Si un dispositivo se sincroniza como cliente sin una sesión interna
    // vigente, no puede conservar una asociación Staff heredada.
    clearStaffOwner: scope === "customer" && !staffSession,
  });

  return NextResponse.json({ ok: true, subscription });
}
