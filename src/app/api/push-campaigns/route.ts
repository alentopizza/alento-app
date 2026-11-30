import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import {
  findPushCampaignRecipients,
  sendPushCampaignRecipients,
  migrateLegacyCustomerPushSubscriptions,
  staffPushPublicKey,
} from "@/lib/driverPush";
import {
  isPushActionType,
  campaignArchiveWhere,
  isPushAudience,
  isPushCampaignAudience,
  normalizePushAction,
  isCustomerPushAudience,
  PUSH_AUDIENCES,
  pushAudienceWhere,
  type PushActionType,
} from "@/lib/pushCampaigns";
import {
  reportOperationalIncident,
  requestIdFromHeaders,
} from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

function absoluteImageUrl(request: NextRequest, value: string | null) {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (!value.startsWith("/")) return null;
  return new URL(value, request.nextUrl.origin).toString();
}

function authError(error: unknown) {
  const forbidden =
    error instanceof Error && error.message === "FORBIDDEN";

  return NextResponse.json(
    { error: forbidden ? "Sin permisos." : "No autorizado." },
    { status: forbidden ? 403 : 401 },
  );
}

export async function GET(request: NextRequest) {
  try {
    await requireStaffSession(["ADMIN"]);
  } catch (error) {
    return authError(error);
  }

  if (request.nextUrl.searchParams.get("view") === "center") return centerData(request);

  const [campaignRows, subscriptions, customerSubscriptions, staffCount, commercialCount, totalCount] = await Promise.all([
    prisma.pushCampaign.findMany({
      where: campaignArchiveWhere(),
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        opens: {
          where: { channel: "WEB" },
          select: { id: true },
        },
      },
    }),
    prisma.driverPushSubscription.findMany({
      where: {
        staffOptIn: true,
        user: { active: true },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        userAgent: true,
        lastSuccessAt: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            roles: true,
          },
        },
      },
    }),
    prisma.driverPushSubscription.findMany({
      where: pushAudienceWhere("CUSTOMERS"),
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        userAgent: true,
        lastSuccessAt: true,
        createdAt: true,
        updatedAt: true,
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    }),
    prisma.driverPushSubscription.count({ where: pushAudienceWhere("ALL_STAFF") }),
    prisma.driverPushSubscription.count({ where: pushAudienceWhere("CUSTOMERS") }),
    prisma.driverPushSubscription.count({ where: { OR: [pushAudienceWhere("ALL_STAFF"), pushAudienceWhere("CUSTOMERS")] } }),
  ]);

  const campaigns = campaignRows.map(({ opens, ...campaign }) => ({
    ...campaign,
    channels: ["WEB"],
    openedCount: opens.length,
  }));

  return NextResponse.json({
    campaigns,
    delivery: {
      webConfigured: Boolean(staffPushPublicKey()),
      webDevices: totalCount,
      staffWebDevices: staffCount,
      customerWebDevices: commercialCount,
      devices: subscriptions,
      customerDevices: customerSubscriptions,
    },
  });
}

function pageNumber(raw: string | null) {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, 100000) : 1;
}

async function centerData(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const allWhere: Prisma.DriverPushSubscriptionWhereInput = { OR: [{ customerOptIn: true }, pushAudienceWhere("ALL_STAFF")] };
  const commercialWhere = pushAudienceWhere("CUSTOMERS");
  const mobileWhere: Prisma.DriverPushSubscriptionWhereInput = { OR: ["Android","iPhone","iPad","iPod","Mobile"].map(value => ({ userAgent: { contains: value, mode: "insensitive" as const } })) };
  const desktopWhere: Prisma.DriverPushSubscriptionWhereInput = { AND: [{ NOT: mobileWhere }, { OR: ["Windows","Macintosh","X11","Linux"].map(value => ({ userAgent: { contains: value, mode: "insensitive" as const } })) }] };
  const filter = params.get("deviceAudience");
  const q = (params.get("q") || "").trim().slice(0, 100);
  const platform = (params.get("platform") || "").trim().slice(0, 30);
  const browser = (params.get("browser") || "").trim().slice(0, 30);
  const deviceWhere: Prisma.DriverPushSubscriptionWhereInput = { AND: [
    filter === "ORDER_ONLY" ? { customerOptIn: true, marketingOptIn: false, staffDevice: false, staffOptIn: false, userId: null } : isPushAudience(filter) ? pushAudienceWhere(filter) : allWhere,
    ...(q ? [{ OR: [
      { customer: { name: { contains: q, mode: "insensitive" as const } } },
      { customer: { phone: { contains: q } } },
      { user: { name: { contains: q, mode: "insensitive" as const } } },
    ] }] : []),
    ...(platform ? [{ userAgent: { contains: platform, mode: "insensitive" as const } }] : []),
    ...(browser ? [{ userAgent: { contains: browser, mode: "insensitive" as const } }] : []),
  ] };
  const size = [10, 25, 50].includes(Number(params.get("size"))) ? Number(params.get("size")) : 10;
  const page = pageNumber(params.get("page"));
  const historyPage = pageNumber(params.get("historyPage"));
  const historyAudience = params.get("historyAudience");
  const period = params.get("period");
  const days = period === "7" ? 7 : period === "30" ? 30 : period === "90" ? 90 : 0;
  const campaignWhere: Prisma.PushCampaignWhereInput = {
    ...campaignArchiveWhere(params.get("archive")),
    ...(isPushAudience(historyAudience) ? { audience: historyAudience } : {}),
    ...(days ? { createdAt: { gte: new Date(Date.now() - days * 86400000) } } : {}),
  };
  const [counts, uniqueCount, deviceCount, historyCount, aggregate, history, recent, devices, legacyCount, openCount, linkedCustomers, mobileCount, desktopCount, customerAlertsCount] = await Promise.all([
    Promise.all(PUSH_AUDIENCES.map(async (audience) => [audience, await prisma.driverPushSubscription.count({ where: pushAudienceWhere(audience) })] as const)),
    prisma.driverPushSubscription.count({ where: allWhere }),
    prisma.driverPushSubscription.count({ where: deviceWhere }),
    prisma.pushCampaign.count({ where: campaignWhere }),
    prisma.pushCampaign.aggregate({ where: campaignArchiveWhere(), _count: { _all: true }, _sum: { webTargetCount: true, webDeliveredCount: true, failedCount: true } }),
    prisma.pushCampaign.findMany({ where: campaignWhere, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (historyPage - 1) * 10, take: 10, include: { _count: { select: { opens: { where: { channel: "WEB" } } } } } }),
    prisma.pushCampaign.findMany({ where: campaignArchiveWhere(), orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 5, include: { _count: { select: { opens: { where: { channel: "WEB" } } } } } }),
    prisma.driverPushSubscription.findMany({ where: deviceWhere, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], skip: (page - 1) * size, take: size, select: { id: true, userAgent: true, lastSuccessAt: true, createdAt: true, updatedAt: true, staffOptIn: true, customerOptIn: true, marketingOptIn: true, marketingConsentAt: true, customerIdentitySource: true, staffDevice: true, _count: { select: { orderSubscriptions: true } }, user: { select: { id: true, name: true, roles: true, active: true } }, customer: { select: { id: true, name: true, phone: true } } } }),
    prisma.customerPushSubscription.count(),
    prisma.pushCampaignOpen.count({ where: { channel: "WEB", campaign: campaignArchiveWhere() } }),
    prisma.driverPushSubscription.groupBy({ by: ["customerId"], where: { ...commercialWhere, customerId: { not: null } } }),
    prisma.driverPushSubscription.count({ where: { AND: [commercialWhere, mobileWhere] } }),
    prisma.driverPushSubscription.count({ where: { AND: [commercialWhere, desktopWhere] } }),
    prisma.driverPushSubscription.count({ where: { customerOptIn: true, staffDevice: false, staffOptIn: false, userId: null, marketingOptIn: false } }),
  ]);
  const serialize = (rows: typeof history) => rows.map(({ _count, ...row }) => ({ ...row, openedCount: _count.opens, channels: ["WEB"] }));
  return NextResponse.json({
    summary: { campaigns: aggregate._count._all, targeted: aggregate._sum.webTargetCount ?? 0, accepted: aggregate._sum.webDeliveredCount ?? 0, failed: aggregate._sum.failedCount ?? 0, opened: openCount, uniqueCount, linkedCustomers: linkedCustomers.length, mobileCount, desktopCount, customerAlertsCount },
    configured: Boolean(staffPushPublicKey()), counts: Object.fromEntries(counts),
    devices, deviceCount, history: serialize(history), historyCount, recent: serialize(recent), legacyCount,
  });
}

export async function POST(request: NextRequest) {
  const requestId = requestIdFromHeaders(request.headers);
  let session;
  try {
    session = await requireStaffSession(["ADMIN"]);
  } catch (error) {
    return authError(error);
  }

  const body = await request.json().catch(() => ({}));
  const title = text(body?.title, 20);
  const subtitle = text(body?.subtitle, 30) || null;
  const message = text(body?.body, 240);
  const imageUrl = text(body?.imageUrl, 1000) || null;
  const audience: unknown = body?.audience;
  const actionType = String(body?.actionType || "") as PushActionType;

  if (!title) {
    return NextResponse.json(
      { error: "Escribe un título para la notificación." },
      { status: 400 },
    );
  }

  if (!message) {
    return NextResponse.json(
      { error: "Escribe el mensaje a enviar." },
      { status: 400 },
    );
  }

  if (!isPushCampaignAudience(audience)) {
    return NextResponse.json(
      { error: "Las nuevas campañas solo se pueden enviar a clientes o domiciliarios." },
      { status: 400 },
    );
  }

  if (!isPushActionType(actionType)) {
    return NextResponse.json(
      { error: "Selecciona qué debe abrir la notificación." },
      { status: 400 },
    );
  }

  let actionValue: string;
  try {
    actionValue = normalizePushAction({
      audience,
      actionType,
      actionValue: text(body?.actionValue, 1000),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "El destino de la notificación no es válido.",
      },
      { status: 400 },
    );
  }

  if (!staffPushPublicKey()) return NextResponse.json({ error: "Web Push no está configurado." }, { status: 503 });
  if (isCustomerPushAudience(audience)) await migrateLegacyCustomerPushSubscriptions();
  const recipients = await findPushCampaignRecipients(audience);
  if (!recipients.length) return NextResponse.json({ error: "No hay suscripciones para esta audiencia." }, { status: 409 });
  if (body?.confirmedTargetCount !== undefined && body.confirmedTargetCount !== recipients.length) {
    return NextResponse.json({ error: "La audiencia cambió. Actualiza y confirma nuevamente antes de enviar.", targeted: recipients.length }, { status: 409 });
  }
  const campaign = await prisma.pushCampaign.create({
    data: {
      title,
      subtitle,
      body: message,
      imageUrl,
      audience,
      channels: ["WEB"],
      actionType,
      actionValue: actionValue || null,
      status: "SENDING",
      createdById: session.userId,
      createdByName: session.name,
    },
  });

  const absoluteImage = absoluteImageUrl(request, imageUrl);
  let webTargetCount = recipients.length;
  let webDeliveredCount = 0;
  let failedCount = 0;

  try {
    const result = await sendPushCampaignRecipients(recipients, {
      title,
      body: subtitle ? `${subtitle} · ${message}` : message,
      url: actionValue,
      tag: `alento-campaign-${campaign.id}`,
      kind: "CUSTOM_CAMPAIGN",
      campaignId: campaign.id,
      imageUrl: absoluteImage,
      requireInteraction: true,
    });

    webTargetCount = result.targeted;
    webDeliveredCount = result.sent;
    failedCount += result.failed;
  } catch (error) {
    failedCount += 1;
    await reportOperationalIncident({
      level: "WARNING",
      category: "PUSH",
      code: "PUSH_CAMPAIGN_DELIVERY_FAILED",
      message:
        error instanceof Error
          ? error.message
          : "Falló el envío de la campaña Push.",
      requestId,
      source: "api/push-campaigns",
      entityType: "PUSH_CAMPAIGN",
      entityId: campaign.id,
      fingerprintKey: campaign.id,
      metadata: {
        audience,
      },
    });
  }

  const updated = await prisma.pushCampaign.update({
    where: { id: campaign.id },
    data: {
      webTargetCount,
      webDeliveredCount,
      failedCount,
      status: webDeliveredCount > 0 ? "SENT" : "FAILED",
      sentAt: new Date(),
    },
  });

  if (failedCount > 0) {
    await reportOperationalIncident({
      level: webDeliveredCount > 0 ? "WARNING" : "ERROR",
      category: "PUSH",
      code:
        webDeliveredCount > 0
          ? "PUSH_CAMPAIGN_PARTIAL_FAILURE"
          : "PUSH_CAMPAIGN_FAILED",
      message:
        webDeliveredCount > 0
          ? `La campaña Push tuvo ${failedCount} entrega(s) fallida(s).`
          : "La campaña Push no logró ninguna entrega.",
      requestId,
      source: "api/push-campaigns",
      entityType: "PUSH_CAMPAIGN",
      entityId: campaign.id,
      fingerprintKey: campaign.id,
      metadata: {
        audience,
        targeted: webTargetCount,
        delivered: webDeliveredCount,
        failed: failedCount,
      },
    });
  }

  return NextResponse.json(
    {
      campaign: updated,
      delivery: {
        targeted: webTargetCount,
        delivered: webDeliveredCount,
        failed: failedCount,
        webDelivered: webDeliveredCount,
      },
    },
    { status: 201 },
  );
}
