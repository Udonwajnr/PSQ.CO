import "server-only";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { conflict, notFoundError } from "@/server/errors/app-error";
import { signature } from "@/server/modules/audit";
import { WITH_LAST_TRY } from "@/server/modules/notifications";
import { endOfDay, startOfDay } from "@/lib/dates";
import { canMove, readyForWork } from "./order.rules";
import {
  byStaff,
  cancel,
  changeStatus,
  closeExceptions,
  lockOrder,
  logEvent,
  reserveForPaidOrder,
} from "./order.state";
import { toStaffOrder, toStaffRow } from "./order.view";

const PAGE_SIZE = 25;
const SORTS = {
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  total: [{ total: "desc" }, { id: "desc" }],
};
const OPEN = { resolvedAt: null };
/** An open problem, money to send back, or a customer waiting for an answer about cancelling. */
const NEEDS_ATTENTION = {
  OR: [
    { exceptions: { some: OPEN } },
    { refundStatus: "REQUIRED" },
    { cancelRequestedAt: { not: null }, status: { not: "CANCELLED" } },
  ],
};

function buildFilter({ q, status, payment, stock, refund, attention, from, to }) {
  const and = (q ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    // Prisma passes % and _ on as wildcards, and _ is common in email addresses.
    .map((word) => ({ searchText: { contains: word.replace(/[\\%_]/g, "\\$&") } }));
  if (status) and.push({ status });
  if (payment) and.push({ paymentStatus: payment });
  if (stock) and.push({ stockStatus: stock });
  if (refund) and.push({ refundStatus: refund });
  if (attention) and.push(NEEDS_ATTENTION);
  if (from) and.push({ createdAt: { gte: startOfDay(from) } });
  if (to) and.push({ createdAt: { lt: endOfDay(to) } });
  return { AND: and };
}

export async function listOrders(actor, query = {}) {
  requirePermission(actor, "orders.read");
  const { page = 1, sort = "newest", pageSize = PAGE_SIZE } = query;
  const where = buildFilter(query);
  const [orders, total] = await Promise.all([
    getDatabase().order.findMany({
      where,
      include: {
        items: { select: { quantity: true } },
        exceptions: { where: OPEN, select: { id: true }, take: 1 },
      },
      orderBy: SORTS[sort],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    getDatabase().order.count({ where }),
  ]);
  return {
    items: orders.map(toStaffRow),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

/** How many orders are at each step, for the tabs above the list. */
export async function countOrders(actor) {
  requirePermission(actor, "orders.read");
  const [rows, attention] = await Promise.all([
    getDatabase().order.groupBy({ by: ["status"], _count: true }),
    getDatabase().order.count({ where: NEEDS_ATTENTION }),
  ]);
  return { ...Object.fromEntries(rows.map(({ status, _count }) => [status, _count])), attention };
}

const inTime = [{ createdAt: "asc" }, { id: "asc" }];
const PARTS = {
  items: {
    orderBy: { position: "asc" },
    include: {
      product: { select: { slug: true, status: true } },
      returns: { orderBy: { createdAt: "asc" } },
    },
  },
  events: { orderBy: inTime },
  notes: { orderBy: inTime },
  payments: { orderBy: inTime },
  exceptions: { orderBy: inTime },
  movements: { orderBy: inTime, include: { item: { select: { sku: true } } } },
  shipments: {
    orderBy: inTime,
    include: { events: { orderBy: [{ occurredAt: "asc" }, { id: "asc" }] } },
  },
  notifications: { orderBy: inTime, include: WITH_LAST_TRY },
};

export async function getOrder(actor, id) {
  requirePermission(actor, "orders.read");
  const order = await getDatabase().order.findUnique({ where: { id }, include: PARTS });
  if (!order) throw notFoundError("There is no such order.");
  return toStaffOrder(order);
}

/** Every change ends by returning the whole order, for people who may do this step but not list orders. */
export async function change(actor, permission, id, work) {
  requirePermission(actor, permission);
  await runInTransaction(async (tx) => work(tx, await lockOrder(tx, id), byStaff(actor)));
  return getOrder({ ...actor, permissions: [...actor.permissions, "orders.read"] }, id);
}

/** Preparing and packed. Leaving and arriving follow from the parcel (shipment.service.js). */
export const moveOrder = (actor, id, { to }) =>
  change(actor, "orders.fulfil", id, async (tx, order, by) => {
    // Checked again when the status changes. Here it only picks the right message.
    if (canMove(order.status, to) && !readyForWork(order)) {
      throw conflict(
        order.paymentStatus === "PAID"
          ? "The stock for this order isn’t set aside yet."
          : "This order isn’t paid, so it can’t go on.",
      );
    }
    await changeStatus(tx, order, to, { by });
  });

/** Never sends money back: a paid order is marked as needing a refund. */
export const cancelOrder = (actor, id, { reason }) =>
  change(actor, "orders.cancel", id, (tx, order, by) => cancel(tx, order, { by, reason }));

export const declineCancellation = (actor, id, { reason }) =>
  change(actor, "orders.cancel", id, async (tx, order, by) => {
    if (!order.cancelRequestedAt) throw conflict("Nobody asked to cancel this order.");
    await tx.order.update({ where: { id }, data: { cancelRequestedAt: null, cancelRequest: null } });
    await logEvent(tx, order, "REQUEST", `Kept the order. ${reason}`, by);
  });

/** For a paid order that was short of stock, once there is enough. */
export const retryStock = (actor, id) =>
  change(actor, "orders.fulfil", id, async (tx, order, by) => {
    if (order.stockStatus !== "SHORT" || order.paymentStatus !== "PAID") {
      throw conflict("This order isn’t waiting for stock.");
    }
    const missing = await reserveForPaidOrder(tx, order, by);
    if (missing.length > 0) throw conflict(`There is still not enough of ${missing.join(" and ")}.`);
    await closeExceptions(
      tx,
      order,
      ["STOCK_SHORT"],
      "Stock was set aside",
      (await signature(tx, actor)).actorName,
    );
  });

export const addNote = (actor, id, { body }) =>
  change(actor, "orders.update", id, async (tx) => {
    const { actorId, actorName } = await signature(tx, actor);
    await tx.orderNote.create({ data: { orderId: id, authorId: actorId, authorName: actorName, body } });
  });

/** Records what a person did about a problem. It changes nothing else: no stock, no money. */
export const resolveException = (actor, id, exceptionId, { resolution }) =>
  change(actor, "orders.cancel", id, async (tx) => {
    const { count } = await tx.orderException.updateMany({
      where: { id: exceptionId, orderId: id, resolvedAt: null },
      data: { resolvedAt: new Date(), resolvedByName: (await signature(tx, actor)).actorName, resolution },
    });
    if (count === 0) throw conflict("This was sorted out already.");
  });
