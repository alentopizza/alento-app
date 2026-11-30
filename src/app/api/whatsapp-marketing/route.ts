import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import { staffAuditActor, writeAuditLog } from "@/lib/auditLog";
import { CUSTOMER_SEGMENTS, customerCommercialSegment, customerFrequencyDays, type MarketingSegment } from "@/lib/customerCommercialSegment";
import { parseWhatsAppMarketingDraft } from "@/lib/whatsappMarketingDraft";

async function admin() {
  try { return await requireStaffSession(["ADMIN"]); } catch { return null; }
}

export async function GET() {
  if (!await admin()) return NextResponse.json({ error: "Acceso exclusivo de administración." }, { status: 403 });
  const [customers, grouped, drafts] = await Promise.all([
    prisma.customer.findMany({ select: { id: true, phone: true } }),
    prisma.order.groupBy({ by: ["customerId"], where: { customerId: { not: null }, status: { not: "CANCELED" } }, _count: { _all: true }, _min: { createdAt: true }, _max: { createdAt: true } }),
    prisma.whatsAppMarketingTemplate.findMany({ orderBy: { updatedAt: "desc" } }),
  ]);
  const orders = new Map(grouped.map(row => [row.customerId, row]));
  const audiences = Object.fromEntries(["ALL", ...CUSTOMER_SEGMENTS].map(segment => [segment, { total: 0, withPhone: 0 }])) as Record<MarketingSegment, {total: number; withPhone: number}>;
  const now = Date.now();
  for (const customer of customers) {
    const row = orders.get(customer.id);
    const count = row?._count._all ?? 0;
    const last = row?._max.createdAt ?? null;
    const segment = customerCommercialSegment({ purchaseCount: count, lastOrderAt: last, frequencyDays: customerFrequencyDays(count, row?._min.createdAt ?? null, last) }, now);
    for (const key of ["ALL", segment] as const) {
      audiences[key].total++;
      if (customer.phone?.trim()) audiences[key].withPhone++;
    }
  }
  return NextResponse.json({ audiences, drafts, sendingEnabled: false, consentVerified: false });
}

export async function POST(request: NextRequest) {
  const session = await admin();
  if (!session) return NextResponse.json({ error: "Acceso exclusivo de administración." }, { status: 403 });
  const raw = await request.json().catch(() => null);
  let data;
  try { data = parseWhatsAppMarketingDraft(raw); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Borrador inválido." }, { status: 400 }); }
  try {
    const draft = await prisma.$transaction(async tx => {
      const row = await tx.whatsAppMarketingTemplate.create({ data: { ...data, createdById: session.userId } });
      await writeAuditLog(tx, { actor: staffAuditActor(session), action: "WHATSAPP_DRAFT_CREATED", entityType: "WHATSAPP_MARKETING_TEMPLATE", entityId: row.id, summary: "Borrador comercial creado.", after: data, source: "api/whatsapp-marketing" });
      return row;
    });
    return NextResponse.json({ draft }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as { code?: string }).code === "P2002" ? "Ya existe ese nombre técnico." : "No fue posible guardar el borrador." }, { status: (error as { code?: string }).code === "P2002" ? 409 : 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await admin();
  if (!session) return NextResponse.json({ error: "Acceso exclusivo de administración." }, { status: 403 });
  const raw = await request.json().catch(() => null);
  if (typeof raw?.id !== "string" || typeof raw?.updatedAt !== "string" || !Number.isFinite(Date.parse(raw.updatedAt))) return NextResponse.json({ error: "Identificador o versión inválida." }, { status: 400 });
  let data;
  try { data = parseWhatsAppMarketingDraft(raw); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Borrador inválido." }, { status: 400 }); }
  try {
    const draft = await prisma.$transaction(async tx => {
      const before = await tx.whatsAppMarketingTemplate.findUnique({ where: { id: raw.id } });
      if (!before) return null;
      const changed = await tx.whatsAppMarketingTemplate.updateMany({ where: { id: raw.id, updatedAt: new Date(raw.updatedAt) }, data });
      if (!changed.count) return null;
      await writeAuditLog(tx, { actor: staffAuditActor(session), action: "WHATSAPP_DRAFT_UPDATED", entityType: "WHATSAPP_MARKETING_TEMPLATE", entityId: raw.id, summary: "Borrador comercial actualizado.", before, after: data, source: "api/whatsapp-marketing" });
      return tx.whatsAppMarketingTemplate.findUnique({ where: { id: raw.id } });
    });
    if (!draft) return NextResponse.json({ error: "El borrador cambió o no existe. Actualiza la biblioteca." }, { status: 409 });
    return NextResponse.json({ draft });
  } catch (error) {
    return NextResponse.json({ error: (error as { code?: string }).code === "P2002" ? "Ya existe ese nombre técnico." : "No fue posible actualizar el borrador." }, { status: (error as { code?: string }).code === "P2002" ? 409 : 500 });
  }
}
