CREATE TABLE "WhatsAppMarketingTemplate" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "segment" TEXT NOT NULL,
  "language" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "headerType" TEXT NOT NULL DEFAULT 'NONE',
  "footer" TEXT NOT NULL DEFAULT '',
  "buttonLabel" TEXT NOT NULL DEFAULT '',
  "buttonUrl" TEXT NOT NULL DEFAULT '',
  "createdById" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WhatsAppMarketingTemplate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WhatsAppMarketingTemplate_name_key" ON "WhatsAppMarketingTemplate"("name");
