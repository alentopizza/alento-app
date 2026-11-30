import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { campaignArchiveWhere, canChangeCampaignArchive } from "@/lib/pushCampaigns";
import { changePushCampaignArchive } from "@/lib/pushCampaignArchive";

describe("archivo de campañas", () => {
  it("excluye archivadas por defecto y conserva filtros de historial", () => {
    expect(campaignArchiveWhere()).toEqual({ archivedAt: null });
    expect(campaignArchiveWhere("ARCHIVED")).toEqual({ archivedAt: { not: null } });
    expect(campaignArchiveWhere("ALL")).toEqual({});
    expect(campaignArchiveWhere("invalid")).toEqual({ archivedAt: null });
    expect(canChangeCampaignArchive("SENDING")).toBe(false);
    expect(canChangeCampaignArchive("SENT")).toBe(true);
  });
});

describe.skipIf(!process.env.DATABASE_URL)("archivo persistente de campañas", () => {
  const actor = { userId: 123456, name: "Administrador de prueba", email: "test@example.invalid" };
  it("excluye todos los resultados, conserva aperturas posteriores y restaura sin duplicar auditoría", async () => {
    const campaign = await prisma.pushCampaign.create({ data: {
      title: "Prueba " + randomUUID(), body: "Prueba", audience: "CUSTOMERS",
      status: "SENT", createdByName: actor.name, webTargetCount: 5, webDeliveredCount: 4, failedCount: 1,
    } });
    const aggregate = () => prisma.pushCampaign.aggregate({ where: { id: campaign.id, ...campaignArchiveWhere() }, _count: { _all: true }, _sum: { webTargetCount: true, webDeliveredCount: true, failedCount: true } });
    const openings = () => prisma.pushCampaignOpen.count({ where: { campaignId: campaign.id, channel: "WEB", campaign: campaignArchiveWhere() } });
    try {
      await prisma.pushCampaignOpen.create({ data: { campaignId: campaign.id, channel: "WEB", recipientKey: "web:test1" } });
      expect((await aggregate())._sum.webDeliveredCount).toBe(4);
      expect(await openings()).toBe(1);
      expect(await changePushCampaignArchive(campaign.id, true, actor)).toEqual({ archived: true, changed: true });
      expect(await changePushCampaignArchive(campaign.id, true, actor)).toEqual({ archived: true, changed: false });
      expect((await aggregate())._count._all).toBe(0);
      expect(await openings()).toBe(0);
      await prisma.pushCampaignOpen.create({ data: { campaignId: campaign.id, channel: "WEB", recipientKey: "web:test2" } });
      expect(await openings()).toBe(0);
      expect(await prisma.pushCampaign.count({ where: { id: campaign.id, ...campaignArchiveWhere("ARCHIVED") } })).toBe(1);
      expect(await changePushCampaignArchive(campaign.id, false, actor)).toEqual({ archived: false, changed: true });
      expect((await aggregate())._sum).toEqual({ webTargetCount: 5, webDeliveredCount: 4, failedCount: 1 });
      expect(await openings()).toBe(2);
      const audits = await prisma.auditLog.findMany({ where: { entityType: "PUSH_CAMPAIGN", entityId: campaign.id }, orderBy: { id: "asc" } });
      expect(audits.map(row => row.action)).toEqual(["PUSH_CAMPAIGN_ARCHIVED", "PUSH_CAMPAIGN_RESTORED"]);
      expect(audits[0].actorUserId).toBe(actor.userId);
    } finally { await prisma.pushCampaign.delete({ where: { id: campaign.id } }); }
  });
  it("bloquea campañas en proceso de envío", async () => {
    const campaign = await prisma.pushCampaign.create({ data: { title: "Prueba", body: "Prueba", audience: "DRIVERS", status: "SENDING", createdByName: actor.name } });
    try {
      await expect(changePushCampaignArchive(campaign.id, true, actor)).rejects.toMatchObject({ status: 409 });
      expect((await prisma.pushCampaign.findUnique({ where: { id: campaign.id } }))?.archivedAt).toBeNull();
    } finally { await prisma.pushCampaign.delete({ where: { id: campaign.id } }); }
  });
});
