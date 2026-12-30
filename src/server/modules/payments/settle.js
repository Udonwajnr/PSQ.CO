import "server-only";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { paystackMode, PaystackError, verifyTransaction } from "@/server/integrations/paystack";
import { logger } from "@/server/logging/logger";
import { orderState } from "@/server/modules/orders";

/*
 * The one place where a payment changes the state of anything. The customer coming back, a webhook, a
 * scheduled check and a member of staff all end here, and here Paystack is asked directly. Whatever
 * the browser or the webhook said is never used.
 */

/** Paystack calls a payment "abandoned" from the moment it opens. Only after this long do we agree. */
const GIVE_UP_AFTER = 10 * 60 * 1000;
const IN_PROGRESS = ["ongoing", "pending", "processing", "queued"];
const clean = (text) => String(text ?? "").slice(0, 200) || null;

/** The reasons not to believe that this money is for this payment. */
function mismatches(payment, found) {
  return [
    found.reference !== payment.reference && "reference",
    BigInt(Number.isSafeInteger(found.amount) ? found.amount : -1) !== payment.amount && "amount",
    found.currency !== payment.currency && "currency",
    found.email.toLowerCase() !== payment.email.toLowerCase() && "email",
    found.mode !== paystackMode() && "test or live mode",
  ].filter(Boolean);
}

/**
 * Asks Paystack about one attempt and records the answer. Safe to call any number of times, from
 * several places at once. Returns "paid", "progress", "unfinished", "failed" or "reversed".
 * Throws a PaystackError when Paystack cannot be asked.
 */
export async function settle(reference) {
  let found;
  try {
    found = await verifyTransaction(reference); // Outside the transaction: nothing waits on Paystack.
  } catch (error) {
    if (error.kind !== "missing") throw error;
    found = { status: "missing", reason: "Paystack never received this payment" };
  }
  const { orderId } = await getDatabase().payment.findUniqueOrThrow({ where: { reference } });
  return runInTransaction(async (tx) => {
    const order = await orderState.lockOrder(tx, orderId);
    const payment = await tx.payment.findUniqueOrThrow({ where: { reference } });
    const save = (data) =>
      tx.payment.update({ where: { id: payment.id }, data: { lastCheckedAt: new Date(), ...data } });

    if (found.status === "success") return succeed(tx, { order, payment, found, save });
    if (found.status === "reversed") return reverse(tx, { order, payment, found, save });
    // Late and repeated news never undoes a payment that arrived.
    if (["SUCCESS", "REVERSED"].includes(payment.status)) {
      await save({});
      return payment.status === "SUCCESS" ? "paid" : "reversed";
    }
    if (IN_PROGRESS.includes(found.status)) {
      await save({});
      return "progress";
    }
    if (found.status === "abandoned") {
      if (payment.status !== "PENDING") return "unfinished";
      const old = Date.now() - payment.createdAt.getTime() > GIVE_UP_AFTER;
      await save(old || !payment.authorizationUrl ? { status: "ABANDONED" } : {});
      if (old) await orderState.paymentDidNotFinish(tx, order, `Payment ${reference} was not finished`);
      return "unfinished";
    }
    if (found.status !== "failed" && found.status !== "missing") {
      logger.warn("Unknown Paystack status", { reference, status: clean(found.status) });
      await save({});
      return "progress";
    }
    if (payment.status !== "FAILED") {
      const reason = clean(found.reason) ?? "Declined";
      await save({ status: "FAILED", failureReason: reason, providerId: found.id || null });
      await orderState.paymentDidNotFinish(tx, order, `Payment ${reference} failed: ${reason}`);
    }
    return "failed";
  });
}

async function succeed(tx, { order, payment, found, save }) {
  if (payment.status === "SUCCESS" || payment.status === "REVERSED") {
    await save({});
    return payment.status === "SUCCESS" ? "paid" : "reversed";
  }
  const wrong = mismatches(payment, found);
  if (wrong.length > 0) {
    const detail = `${payment.reference}: ${wrong.join(", ")}`;
    logger.error("Payment does not match its order", {
      orderId: order.id,
      reference: payment.reference,
      wrong,
    });
    if (payment.status !== "FAILED") {
      await orderState.paymentDidNotFinish(tx, order, `Payment not accepted. Different ${wrong.join(", ")}`);
    }
    await save({ status: "FAILED", failureReason: `Not accepted: different ${wrong.join(", ")}` });
    await orderState.raiseException(tx, order, "PAYMENT_MISMATCH", detail);
    return "failed";
  }
  const applied = await orderState.applyPayment(tx, order, {
    reference: payment.reference,
    paidAt: found.paidAt ?? new Date(),
  });
  const now = new Date();
  await save({
    status: "SUCCESS",
    providerId: found.id,
    channel: clean(found.channel),
    failureReason: null,
    verifiedAt: now,
    appliedAt: applied ? now : null,
  });
  logger.info("Payment confirmed", { orderId: order.id, reference: payment.reference, applied });
  return "paid";
}

async function reverse(tx, { order, payment, found, save }) {
  if (payment.status === "REVERSED") return "reversed";
  await save({ status: "REVERSED", providerId: found.id, failureReason: clean(found.reason) });
  if (payment.appliedAt) {
    await orderState.reversePayment(tx, order, payment.reference);
  } else if (payment.status === "SUCCESS") {
    await tx.orderException.updateMany({
      where: { orderId: order.id, type: "PAID_TWICE", detail: payment.reference, resolvedAt: null },
      data: { resolvedAt: new Date(), resolvedByName: "System", resolution: "Refund confirmed by Paystack" },
    });
  } else {
    await orderState.paymentDidNotFinish(tx, order, `Payment ${payment.reference} was sent back`);
  }
  return "reversed";
}

/** Settles, but treats "Paystack cannot be asked" as an answer. */
export async function trySettle(reference) {
  try {
    return await settle(reference);
  } catch (error) {
    if (!(error instanceof PaystackError)) throw error;
    logger.warn("Paystack could not be asked", { reference, kind: error.kind, status: error.status });
    return "unreachable";
  }
}
