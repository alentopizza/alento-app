import { prisma } from "@/lib/prisma";
import { staffAuditActor, writeAuditLog } from "@/lib/auditLog";
import { canChangeCampaignArchive } from "@/lib/pushCampaigns";

export class CampaignArchiveError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export async function changePushCampaignArchive(
  id: string,
  archive: boolean,
  session: { userId: number; name: string; email: string },
) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.pushCampaign.findUnique({ where: { id }, select: { id: true, title: true, status: true, archivedAt: true, archivedById: true, archivedByName: true } });
    if (!current) throw new CampaignArchiveError("Campaña no encontrada.", 404);
    if (!canChangeCampaignArchive(current.status)) throw new CampaignArchiveError("No se puede modificar una campaña en proceso de envío.", 409);
    if (Boolean(current.archivedAt) === archive) return { archived: archive, changed: false };
    const next = archive
      ? { archivedAt: new Date(), archivedById: session.userId, archivedByName: session.name }
      : { archivedAt: null, archivedById: null, archivedByName: null };
    const changed = await tx.pushCampaign.updateMany({
      where: { id, status: current.status, archivedAt: current.archivedAt },
      data: next,
    });
    if (!changed.count) throw new CampaignArchiveError("La campaña cambió. Actualiza e inténtalo nuevamente.", 409);
    await writeAuditLog(tx, {
      actor: staffAuditActor(session),
      action: archive ? "PUSH_CAMPAIGN_ARCHIVED" : "PUSH_CAMPAIGN_RESTORED",
      entityType: "PUSH_CAMPAIGN",
      entityId: id,
      summary: archive ? "Campaña retirada de las métricas comerciales." : "Campaña reincorporada a las métricas comerciales.",
      before: { archivedAt: current.archivedAt, archivedById: current.archivedById, archivedByName: current.archivedByName },
      after: next,
      source: "api/push-campaigns/archive",
    });
    return { archived: archive, changed: true };
  });
}
