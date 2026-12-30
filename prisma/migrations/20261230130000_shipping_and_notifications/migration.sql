-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('PENDING', 'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED_TO_SENDER', 'CANCELLED');

-- CreateEnum
CREATE TYPE "UpdateSource" AS ENUM ('STAFF', 'PROVIDER', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('WAITING', 'SENDING', 'SENT', 'FAILED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('ORDER_PLACED', 'PAYMENT_CONFIRMED', 'ORDER_PROCESSING', 'ORDER_READY', 'ORDER_CANCELLED', 'SHIPPED', 'TRACKING_ADDED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ExceptionType" ADD VALUE 'DELIVERY_FAILED';
ALTER TYPE "ExceptionType" ADD VALUE 'PARCEL_RETURNED';

ALTER TYPE "EventKind" ADD VALUE 'SHIPMENT';

-- DropForeignKey
ALTER TABLE "shipments" DROP CONSTRAINT "shipments_orderId_fkey";

-- DropIndex
DROP INDEX "shipments_orderId_key";

-- AlterTable
ALTER TABLE "shipments" ADD COLUMN     "cost" BIGINT,
ADD COLUMN     "nextSyncAt" TIMESTAMPTZ(3),
ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'manual',
ADD COLUMN     "status" "ShipmentStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "syncFailures" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "dispatchedAt" DROP NOT NULL;

-- CreateTable
CREATE TABLE "shipment_events" (
    "id" UUID NOT NULL,
    "shipmentId" UUID NOT NULL,
    "from" "ShipmentStatus",
    "to" "ShipmentStatus" NOT NULL,
    "applied" BOOLEAN NOT NULL DEFAULT true,
    "source" "UpdateSource" NOT NULL,
    "actorId" UUID,
    "actorName" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "externalStatus" TEXT,
    "eventKey" TEXT,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "shipmentId" UUID,
    "kind" "NotificationKind" NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'email',
    "dedupeKey" TEXT NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'WAITING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMPTZ(3),
    "sentBy" TEXT,
    "sentAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_tries" (
    "id" UUID NOT NULL,
    "notificationId" UUID NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_tries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shipment_events_shipmentId_occurredAt_id_idx" ON "shipment_events"("shipmentId", "occurredAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "shipment_events_shipmentId_eventKey_key" ON "shipment_events"("shipmentId", "eventKey");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_dedupeKey_key" ON "notifications"("dedupeKey");

-- CreateIndex
CREATE INDEX "notifications_orderId_createdAt_idx" ON "notifications"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_nextAttemptAt_idx" ON "notifications"("nextAttemptAt") WHERE (status = 'WAITING' OR status = 'SENDING');

-- CreateIndex
CREATE INDEX "notifications_status_createdAt_idx" ON "notifications"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notification_tries_notificationId_createdAt_idx" ON "notification_tries"("notificationId", "createdAt");

-- CreateIndex
CREATE INDEX "shipments_orderId_idx" ON "shipments"("orderId");

-- CreateIndex
CREATE INDEX "shipments_status_createdAt_idx" ON "shipments"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "shipments_createdAt_id_idx" ON "shipments"("createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "shipments_nextSyncAt_idx" ON "shipments"("nextSyncAt") WHERE ("nextSyncAt" IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "one_open_parcel" ON "shipments"("orderId") WHERE (status <> 'CANCELLED' AND status <> 'RETURNED_TO_SENDER');

-- CreateIndex
CREATE UNIQUE INDEX "one_parcel_per_tracking_number" ON "shipments"("provider", "carrier", "trackingNumber") WHERE ("trackingNumber" <> '');

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_events" ADD CONSTRAINT "shipment_events_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_tries" ADD CONSTRAINT "notification_tries_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Parcels recorded before this change had left the store by definition.
UPDATE "shipments" SET "status" = CASE WHEN "deliveredAt" IS NULL THEN 'PICKED_UP' ELSE 'DELIVERED' END::"ShipmentStatus";
INSERT INTO "shipment_events" ("id", "shipmentId", "from", "to", "source", "actorName", "note", "occurredAt")
  SELECT gen_random_uuid(), "id", NULL, 'PICKED_UP', 'SYSTEM', 'System', 'Recorded before parcels had a history', "dispatchedAt"
  FROM "shipments" WHERE "dispatchedAt" IS NOT NULL;
INSERT INTO "shipment_events" ("id", "shipmentId", "from", "to", "source", "actorName", "note", "occurredAt")
  SELECT gen_random_uuid(), "id", 'PICKED_UP', 'DELIVERED', 'SYSTEM', 'System', 'Recorded before parcels had a history', "deliveredAt"
  FROM "shipments" WHERE "deliveredAt" IS NOT NULL;

-- Rules Prisma cannot express.
ALTER TABLE "shipments"
  ADD CONSTRAINT "shipments_cost" CHECK ("cost" IS NULL OR "cost" >= 0),
  ADD CONSTRAINT "shipments_left" CHECK ("status" IN ('PENDING', 'READY_FOR_PICKUP', 'CANCELLED') OR "dispatchedAt" IS NOT NULL),
  ADD CONSTRAINT "shipments_delivered" CHECK (("status" = 'DELIVERED') = ("deliveredAt" IS NOT NULL));
CREATE FUNCTION "refuse_parcel_history_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The history of a parcel cannot be changed.';
END $$;
CREATE TRIGGER "shipment_events_are_final" BEFORE UPDATE OR DELETE ON "shipment_events"
  FOR EACH ROW EXECUTE FUNCTION "refuse_parcel_history_change"();
