import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { CampaignArchiveError, changePushCampaignArchive } from "@/lib/pushCampaignArchive";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let session;
  try {
    session = await requireStaffSession(["ADMIN"]);
  } catch (error) {
    const forbidden = error instanceof Error && error.message === "FORBIDDEN";
    return NextResponse.json({ error: forbidden ? "Sin permisos." : "No autorizado." }, { status: forbidden ? 403 : 401 });
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.archived !== "boolean") return NextResponse.json({ error: "Acción de archivo inválida." }, { status: 400 });
  const { id } = await params;
  try {
    return NextResponse.json(await changePushCampaignArchive(id, body.archived, session));
  } catch (error) {
    if (error instanceof CampaignArchiveError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "No fue posible actualizar la campaña. Revisa el historial antes de repetir." }, { status: 500 });
  }
}
