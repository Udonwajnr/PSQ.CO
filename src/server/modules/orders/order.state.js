import "server-only";
import { conflict, notFoundError } from "@/server/errors/app-error";
import { signature } from "@/server/modules/audit";
import { confirmStock, fulfilStock, holdStock, releaseStock } from "@/server/modules/inventory";
import { queueNotification } from "@/server/modules/notifications";
import { canMove, readyForWork } from "./order.rules";
import { cancelOpenParcel } from "./shipment.cancel";

/*
 * The only code that changes an order's status, payment status, stock status or refund status. Each
 * function runs in the caller's transaction, on an order that lockOrder() returned, and keeps `order`
 * up to date. What happened is written to the order's history in the same transaction.
 */

const PARTS = {
  items: { orderBy: { position: "asc" }, include: { returns: true } },
  shipments: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
};

/** Everything that changes an order starts here, so two changes to it happen one after the other. */
export async function lockOrder(tx, id) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
  const order = await tx.order.findUnique({ where: { id }, include: PARTS });
  if (!order) throw notFoundError("There is no such order.");
  return order;
}

const SYSTEM = { kind: "SYSTEM" };
export const byCustomer = { kind: "CUSTOMER" };
export const byStaff = (actor) => ({ kind: "STAFF", actor });

/** No names of customers here: they would outlive a deleted account. */
export async function logEvent(tx, order, kind, note, by = SYSTEM, change = {}) {
  const who =
    by.kind === "STAFF"
      ? await signature(tx, by.actor)
      : { actorId: null, actorName: by.kind === "CUSTOMER" ? "Customer" : "System" };
  await tx.orderEvent.create({
    data: { orderId: order.id, kind, note, actorKind: by.kind, ...who, ...change },
  });
}

async function write(tx, order, data) {
  await tx.order.update({ where: { id: order.id }, data });
  Object.assign(order, data);
}

/** Leaving and arriving are announced by the parcel, which knows the tracking number. */
const NOTICES = {
  CONFIRMED: "PAYMENT_CONFIRMED",
  PROCESSING: "ORDER_PROCESSING",
  READY_FOR_SHIPMENT: "ORDER_READY",
  CANCELLED: "ORDER_CANCELLED",
};

export async function changeStatus(tx, order, to, { by = SYSTEM, note = "", data = {} } = {}) {
  const from = order.status;
  if (!canMove(from, to)) {
    throw conflict("The order is not at that step any more. Refresh to see where it is.");
  }
  await write(tx, order, { ...data, status: to });
  await logEvent(tx, order, "STATUS", note, by, { from, to });
  if (NOTICES[to]) await queueNotification(tx, { orderId: order.id, kind: NOTICES[to], key: order.id });
}

/** Tells staff that a person must act. The same open problem is recorded once. */
export async function raiseException(tx, order, type, detail) {
  await tx.$executeRaw`
    INSERT INTO order_exceptions (id, "orderId", type, detail)
    VALUES (gen_random_uuid(), ${order.id}::uuid, ${type}::"ExceptionType", ${detail})
    ON CONFLICT ("orderId", type, detail) WHERE "resolvedAt" IS NULL DO NOTHING`;
}

export const closeExceptions = (tx, order, types, resolution, name = "System") =>
  tx.orderException.updateMany({
    where: { orderId: order.id, type: { in: types }, resolvedAt: null },
    data: { resolvedAt: new Date(), resolvedByName: name, resolution },
  });

/* Payment. Called by the payments module only, after Paystack confirmed what is claimed here. */

/** Sets stock aside for someone about to pay. Throws when a piece is gone, before any money moves. */
export async function beginPayment(tx, order, holdUntil) {
  const missing = await holdStock(tx, order, holdUntil);
  if (missing.length > 0) {
    throw conflict(`${missing.join(" and ")} sold out before you paid. Nothing was charged.`);
  }
  if (order.stockStatus !== "HELD") {
    await logEvent(tx, order, "STOCK", "Stock held while the customer pays");
  }
  await write(tx, order, { stockStatus: "HELD", paymentStatus: "PENDING" });
}

/** An attempt ended without money. The hold stays until it expires, so trying again is quick. */
export async function paymentDidNotFinish(tx, order, note) {
  if (order.paymentStatus === "PENDING") await write(tx, order, { paymentStatus: "UNPAID" });
  await logEvent(tx, order, "PAYMENT", note);
}

/**
 * The money arrived. Returns false when the order had been paid already, so the caller does not apply
 * this payment. A payment is never dropped: what cannot be fulfilled goes to staff.
 */
export async function applyPayment(tx, order, { reference, paidAt }) {
  if (order.paidAt) {
    await raiseException(tx, order, "PAID_TWICE", reference);
    await logEvent(tx, order, "PAYMENT", `Paid a second time, ${reference}. This money must go back.`);
    return false;
  }
  await write(tx, order, { paymentStatus: "PAID", paidAt });
  await logEvent(tx, order, "PAYMENT", `Paystack confirmed payment ${reference}`);

  if (order.status === "CANCELLED") {
    await write(tx, order, { refundStatus: "REQUIRED" });
    await raiseException(tx, order, "PAID_AFTER_CANCEL", reference);
    await logEvent(tx, order, "REFUND", "Paid after the order was cancelled. A refund is needed.");
    return true;
  }
  await changeStatus(tx, order, "CONFIRMED", { note: "Payment confirmed" });
  await reserveForPaidOrder(tx, order);
  return true;
}

/** Also what "Try again" does after new stock came in. Returns the names of what is missing. */
export async function reserveForPaidOrder(tx, order, by = SYSTEM) {
  const missing = await confirmStock(tx, order, by.actor ?? null);
  if (missing.length > 0) {
    const detail = missing.join(" and ");
    if (order.stockStatus !== "SHORT") {
      await write(tx, order, { stockStatus: "SHORT" });
      await logEvent(tx, order, "STOCK", `Not enough stock: ${detail}`, by);
    }
    await raiseException(tx, order, "STOCK_SHORT", detail);
    return missing;
  }
  await write(tx, order, { stockStatus: "RESERVED" });
  await logEvent(tx, order, "STOCK", "Stock set aside for this order", by);
  return [];
}

/** Paystack says the money went back: a refund, or a bank dispute the customer won. */
export async function reversePayment(tx, order, reference) {
  const expected = order.refundStatus === "REQUIRED";
  await write(tx, order, { paymentStatus: "REVERSED", refundStatus: "REFUNDED", refundedAt: new Date() });
  await logEvent(tx, order, "REFUND", `Paystack confirmed that ${reference} was sent back`);
  if (expected) {
    await closeExceptions(tx, order, ["PAID_AFTER_CANCEL", "STOCK_SHORT"], "Refund confirmed by Paystack");
  } else {
    await raiseException(tx, order, "PAYMENT_REVERSED", reference);
  }
}

/* The parcel. Called by shipment.state.js only. */

/** The pieces leave the building. A second parcel for the same order changes nothing here. */
export async function orderLeft(tx, order, { by = SYSTEM, carrier }) {
  if (order.status === "SHIPPED") return;
  if (canMove(order.status, "SHIPPED") && !readyForWork(order)) {
    throw conflict("This order isn’t paid, or its stock isn’t set aside, so it can’t leave.");
  }
  await changeStatus(tx, order, "SHIPPED", {
    by,
    note: `Sent with ${carrier}`,
    data: { stockStatus: "FULFILLED" },
  });
  await fulfilStock(tx, order.id, by.actor ?? null);
}

export const orderDelivered = (tx, order, { by = SYSTEM, at }) =>
  changeStatus(tx, order, "DELIVERED", { by, data: { deliveredAt: at } });

/* Cancelling and stock. */

export async function giveStockBack(tx, order, reason, by = SYSTEM) {
  const released = await releaseStock(tx, order.id, { reason, actor: by.actor ?? null });
  if (released > 0) {
    await write(tx, order, { stockStatus: "RELEASED" });
    await logEvent(tx, order, "STOCK", `Stock back on sale. ${reason}`, by);
  }
  return released;
}

export async function cancel(tx, order, { by, reason }) {
  await changeStatus(tx, order, "CANCELLED", {
    by,
    note: reason,
    data: { cancelledAt: new Date(), cancelReason: reason },
  });
  await cancelOpenParcel(tx, order.id, by);
  await giveStockBack(tx, order, "Order cancelled", by);
  if (order.stockStatus === "SHORT") await write(tx, order, { stockStatus: "NONE" });
  if (order.paymentStatus === "PAID") {
    await write(tx, order, { refundStatus: "REQUIRED" });
    await logEvent(tx, order, "REFUND", "A refund is needed. None has been sent.", by);
  }
  await closeExceptions(tx, order, ["STOCK_SHORT"], "The order was cancelled");
}

/** Orders with a hold that has run out. The payments module asks Paystack about each one first. */
export const findExpiredHolds = (database, limit) =>
  database.order.findMany({
    where: { reservations: { some: { status: "HELD", expiresAt: { lt: new Date() } } } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

export const findOverdueOrders = (database, limit) =>
  database.order.findMany({
    where: { status: "PENDING_PAYMENT", payBefore: { lt: new Date() } },
    select: { id: true },
    orderBy: { payBefore: "asc" },
    take: limit,
  });

export const holdHasEnded = async (tx, orderId) =>
  (await tx.stockReservation.count({
    where: { orderId, status: "HELD", expiresAt: { lt: new Date() } },
  })) > 0;
