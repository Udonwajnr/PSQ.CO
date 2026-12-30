import "server-only";
import { HOLD_MINUTES } from "@/config/order-policy";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { paystackMode } from "@/server/integrations/paystack";
import { logger } from "@/server/logging/logger";
import { orderState } from "@/server/modules/orders";
import { trySettle } from "./settle";
import { processWebhook } from "./webhook.service";

/*
 * What must happen when nobody is looking. Run it every few minutes with a real scheduler. Each step
 * finds its work in the database, so a missed run is made up by the next one, and two runs at once do
 * no harm: every change locks its order and checks again.
 */
const MINUTE = 60 * 1000;
const BATCH = 50;
const ago = (minutes) => new Date(Date.now() - minutes * MINUTE);

export async function runDueWork() {
  const done = { webhooks: 0, payments: 0, holdsReleased: 0, holdsExtended: 0, ordersCancelled: 0 };
  if (paystackMode()) {
    done.webhooks = await retryWebhooks();
    done.payments = await checkOpenPayments();
  }
  await endHolds(done);
  await cancelOverdue(done);
  return done;
}

/** Received but never finished, for example because the server restarted at that moment. */
async function retryWebhooks() {
  const rows = await getDatabase().paymentWebhook.findMany({
    where: { status: { in: ["RECEIVED", "FAILED"] }, receivedAt: { lt: ago(1), gt: ago(3 * 24 * 60) } },
    orderBy: { receivedAt: "asc" },
    take: BATCH,
  });
  for (const { id } of rows) await processWebhook(id);
  return rows.length;
}

/** People who paid and closed the window, when the webhook did not arrive either. */
async function checkOpenPayments() {
  const rows = await getDatabase().payment.findMany({
    where: {
      status: "PENDING",
      createdAt: { lt: ago(2) },
      OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: ago(5) } }],
    },
    orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } },
    take: BATCH,
  });
  for (const { reference } of rows) await trySettle(reference);
  return rows.length;
}

/** "clear" when Paystack says that no attempt of this order can have taken, or be taking, money. */
async function askAbout(orderId) {
  const attempts = await getDatabase().payment.findMany({
    where: { orderId, status: { in: ["PENDING", "ABANDONED"] } },
  });
  if (attempts.length === 0) return "clear";
  if (!paystackMode()) return "unreachable";
  const states = [];
  for (const { reference } of attempts) states.push(await trySettle(reference));
  if (states.includes("paid")) return "paid";
  if (states.includes("unreachable")) return "unreachable";
  return states.includes("progress") ? "progress" : "clear";
}

/** A hold that ran out goes back on sale, but only after Paystack said that no money is on its way. */
async function endHolds(done) {
  for (const { id } of await orderState.findExpiredHolds(getDatabase(), BATCH)) {
    const answer = await askAbout(id);
    if (answer === "unreachable") logger.warn("Hold kept: Paystack could not be asked", { orderId: id });
    if (answer === "paid" || answer === "unreachable") continue;
    await runInTransaction(async (tx) => {
      const order = await orderState.lockOrder(tx, id);
      if (order.paidAt || !(await orderState.holdHasEnded(tx, id))) return;
      if (answer === "progress") {
        await tx.stockReservation.updateMany({
          where: { orderId: id, status: "HELD" },
          data: { expiresAt: new Date(Date.now() + HOLD_MINUTES * MINUTE) },
        });
        done.holdsExtended += 1;
        return;
      }
      await orderState.giveStockBack(tx, order, "The customer did not pay in time");
      done.holdsReleased += 1;
    });
  }
}

async function cancelOverdue(done) {
  for (const { id } of await orderState.findOverdueOrders(getDatabase(), BATCH)) {
    if ((await askAbout(id)) !== "clear") continue;
    await runInTransaction(async (tx) => {
      const order = await orderState.lockOrder(tx, id);
      if (order.status !== "PENDING_PAYMENT" || order.paidAt) return;
      await orderState.cancel(tx, order, { reason: "Not paid in time" });
      done.ordersCancelled += 1;
    });
  }
}
