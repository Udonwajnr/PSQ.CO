import "server-only";
import { randomBytes } from "node:crypto";
import { getServerEnv } from "@/config/env";
import { HOLD_MINUTES } from "@/config/order-policy";
import { siteConfig } from "@/config/site";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { uniqueViolation } from "@/server/db/errors";
import { conflict, serviceUnavailable } from "@/server/errors/app-error";
import { initializeTransaction, paystackMode, PaystackError } from "@/server/integrations/paystack";
import { logger } from "@/server/logging/logger";
import { canPay, findOrderId, orderState } from "@/server/modules/orders";
import { settle, trySettle } from "./settle";

/** Someone who presses twice, or comes back at once, continues the payment they already opened. */
const REUSE_FOR = 10 * 60 * 1000;
/** Longer than a request to Paystack can take. */
const OPENING_FOR = 40 * 1000;

const holdUntil = () => new Date(Date.now() + HOLD_MINUTES * 60 * 1000);
const notNow = () =>
  serviceUnavailable(
    "The payment page can’t be opened right now. Nothing was charged. Try again in a minute.",
  );
const findPending = (orderId) => getDatabase().payment.findFirst({ where: { orderId, status: "PENDING" } });

function callbackUrl() {
  const { PAYSTACK_CALLBACK_URL, APPLICATION_URL } = getServerEnv();
  return PAYSTACK_CALLBACK_URL ?? new URL("/payment/return", APPLICATION_URL ?? siteConfig.url).href;
}

/**
 * Opens a payment for an order the caller may see. The caller sends no amount, no email and no
 * currency: all three come from the order. Returns `{ url }` to go to, or `{ state }` when there is
 * nothing to open: "paid" or "progress".
 */
export async function startPayment(actor, ref) {
  if (!paystackMode()) throw serviceUnavailable("Online payment isn’t set up yet. Your order is saved.");
  const orderId = await findOrderId(actor, ref);

  const pending = await findPending(orderId);
  if (pending) {
    const answer = await resume(pending);
    if (answer) return answer;
  }
  const payment = await open(orderId);
  return { url: await initialize(payment) };
}

/** Never opens a second payment while the first may still take money. Null means: open a new one. */
async function resume(payment) {
  const age = Date.now() - payment.createdAt.getTime();
  if (!payment.initializedAt && age < OPENING_FOR) {
    throw conflict("The payment page is already opening. Wait a moment.");
  }
  const state = await trySettle(payment.reference);
  if (state === "unreachable") throw notNow();
  if (state === "paid" || state === "progress") return { state };
  if (state === "unfinished" && payment.authorizationUrl && age < REUSE_FOR) {
    await runInTransaction(async (tx) => {
      const order = await orderState.lockOrder(tx, payment.orderId);
      requirePayable(order);
      await orderState.beginPayment(tx, order, holdUntil());
    });
    return { url: payment.authorizationUrl };
  }
  return null;
}

function requirePayable(order) {
  if (order.paidAt) throw conflict("This order is already paid.");
  if (order.status === "CANCELLED") throw conflict("This order was cancelled.");
  if (!canPay(order)) throw conflict("This order wasn’t paid in time. Place it again to see today’s prices.");
  if (order.currency !== siteConfig.currency || order.total <= 0n) {
    logger.error("Order cannot be paid online", { orderId: order.id, currency: order.currency });
    throw conflict("This order can’t be paid online. Contact the store.");
  }
}

/** Sets the stock aside and records the attempt before Paystack hears about it, so none is ever lost. */
async function open(orderId) {
  try {
    return await runInTransaction(async (tx) => {
      const order = await orderState.lockOrder(tx, orderId);
      requirePayable(order);
      await orderState.beginPayment(tx, order, holdUntil());
      const payment = await tx.payment.create({
        data: {
          orderId,
          provider: "paystack",
          // Random, so nobody can guess another order's reference.
          reference: `${order.number}-${randomBytes(12).toString("hex")}`,
          amount: order.total,
          currency: order.currency,
          email: order.email,
        },
      });
      return { ...payment, orderNumber: order.number };
    });
  } catch (error) {
    if (uniqueViolation(error)) throw conflict("The payment page is already opening. Wait a moment.");
    throw error;
  }
}

async function initialize(payment) {
  const { reference } = payment;
  try {
    const { authorizationUrl, accessCode } = await initializeTransaction({
      email: payment.email,
      amount: Number(payment.amount),
      currency: payment.currency,
      reference,
      callbackUrl: callbackUrl(),
      metadata: { order_number: payment.orderNumber, cancel_action: callbackUrl() },
    });
    await getDatabase().payment.update({
      where: { reference },
      data: { authorizationUrl, accessCode, initializedAt: new Date() },
    });
    return authorizationUrl;
  } catch (error) {
    if (!(error instanceof PaystackError)) throw error;
    logger.error("Payment not opened", {
      reference,
      kind: error.kind,
      status: error.status,
      code: error.code,
    });
    // This request is over, so the next press does not have to wait for it.
    await getDatabase().payment.update({ where: { reference }, data: { initializedAt: new Date() } });
    if (error.kind === "refused") await refuse(payment);
    // No answer: it may exist at Paystack. Ask. If that fails too it stays open, and the next try,
    // or the scheduled check, asks again before anything new is started.
    else await settle(reference).catch(() => {});
    throw notNow();
  }
}

const refuse = ({ reference, orderId }) =>
  runInTransaction(async (tx) => {
    const order = await orderState.lockOrder(tx, orderId);
    await tx.payment.update({
      where: { reference },
      data: { status: "FAILED", failureReason: "Paystack refused to open the payment" },
    });
    await orderState.paymentDidNotFinish(tx, order, `Payment ${reference} could not be opened`);
  });
