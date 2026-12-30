-- DropIndex
DROP INDEX "orders_email_idx";

-- CreateIndex
CREATE INDEX "orders_refundedAt_idx" ON "orders"("refundedAt") WHERE ("refundedAt" IS NOT NULL);

-- CreateIndex
CREATE INDEX "orders_deliveredAt_idx" ON "orders"("deliveredAt") WHERE ("deliveredAt" IS NOT NULL);

-- CreateIndex
CREATE INDEX "orders_email_paidAt_idx" ON "orders"("email", "paidAt");

