ALTER TABLE "PushCampaign"
  ADD COLUMN "archivedAt" TIMESTAMP(3),
  ADD COLUMN "archivedById" INTEGER,
  ADD COLUMN "archivedByName" TEXT;
CREATE INDEX "PushCampaign_archivedAt_createdAt_idx" ON "PushCampaign"("archivedAt", "createdAt");
