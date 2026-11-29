ALTER TABLE "DriverPushSubscription" ADD COLUMN "marketingOptIn" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "marketingConsentAt" TIMESTAMP(3), ADD COLUMN "customerIdentitySource" TEXT,
ADD COLUMN "staffDevice" BOOLEAN NOT NULL DEFAULT false;
UPDATE "DriverPushSubscription" SET "staffDevice" = true WHERE "staffOptIn" OR "userId" IS NOT NULL;
UPDATE "DriverPushSubscription" SET "customerIdentitySource" = CASE WHEN "customerId" IS NULL THEN 'ANONYMOUS' ELSE 'LEGACY' END WHERE "customerOptIn";
CREATE TABLE "OrderPushSubscription" (
 "orderId" INTEGER NOT NULL, "subscriptionId" TEXT NOT NULL, "customerId" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "OrderPushSubscription_pkey" PRIMARY KEY ("orderId","subscriptionId")
);
CREATE INDEX "OrderPushSubscription_subscriptionId_idx" ON "OrderPushSubscription"("subscriptionId");
ALTER TABLE "OrderPushSubscription" ADD CONSTRAINT "OrderPushSubscription_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderPushSubscription" ADD CONSTRAINT "OrderPushSubscription_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "DriverPushSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "OrderPushEvent" (
 "orderId" INTEGER NOT NULL, "milestone" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "OrderPushEvent_pkey" PRIMARY KEY ("orderId","milestone")
);
ALTER TABLE "OrderPushEvent" ADD CONSTRAINT "OrderPushEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
