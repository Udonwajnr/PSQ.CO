import "server-only";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { conflict, notFoundError, unauthenticated, validationError } from "@/server/errors/app-error";
import { deliver, deliveryMode, orderLinkMessage } from "@/server/integrations/email";
import { logger } from "@/server/logging/logger";
import { hashKey, privateOrderUrl } from "@/server/security/order-key";
import { ORDER_KEY, ORDER_NUMBER } from "./order.access";
import { canAskToCancel, canCancelFreely, canReturn, returnable } from "./order.rules";
import { byCustomer, cancel, lockOrder, logEvent } from "./order.state";
import { hideDetails, toCustomerOrder, toSummary } from "./order.view";

/* What a customer does with an order. Someone else's order is always "not found". */

const missing = () => notFoundError("There is no such order.");
const PAGE_SIZE = 10;

/** `ref` is the number of an order of the signed-in account, or the key from a private link. */
export async function findOrderId(actor, ref) {
  let where = null;
  if (ORDER_NUMBER.test(ref) && actor) where = { number: ref, userId: actor.id };
  else if (ORDER_KEY.test(ref)) where = { accessHash: hashKey(ref) };
  const order = where && (await getDatabase().order.findFirst({ where, select: { id: true } }));
  if (!order) throw missing();
  return order.id;
}

const PARTS = {
  items: {
    orderBy: { position: "asc" },
    include: {
      product: { select: { slug: true, status: true } },
      returns: { orderBy: { createdAt: "asc" } },
    },
  },
  events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  shipments: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { events: { orderBy: [{ occurredAt: "asc" }, { id: "asc" }] } },
  },
};

async function load(id, ref) {
  const order = toCustomerOrder(
    await getDatabase().order.findUniqueOrThrow({ where: { id }, include: PARTS }),
  );
  return ORDER_NUMBER.test(ref) ? order : hideDetails(order);
}

export const getOwnOrder = async (actor, ref) => load(await findOrderId(actor, ref), ref);

export async function listOwnOrders(actor, { page = 1 } = {}) {
  if (!actor) throw unauthenticated();
  const where = { userId: actor.id };
  const [orders, total] = await Promise.all([
    getDatabase().order.findMany({
      where,
      include: { items: { orderBy: { position: "asc" } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getDatabase().order.count({ where }),
  ]);
  return {
    items: orders.map(toSummary),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}

/** Cancels an unpaid order at once. For a paid one it asks staff, and says so. */
export async function cancelOwnOrder(actor, ref, { reason }) {
  const id = await findOrderId(actor, ref);
  await runInTransaction(async (tx) => {
    const order = await lockOrder(tx, id);
    if (canCancelFreely(order)) {
      await cancel(tx, order, { by: byCustomer, reason: reason || "Cancelled by the customer" });
    } else if (canAskToCancel(order)) {
      await tx.order.update({
        where: { id },
        data: { cancelRequestedAt: new Date(), cancelRequest: reason },
      });
      await logEvent(tx, order, "REQUEST", "Asked to cancel the order", byCustomer);
    } else {
      throw conflict("This order can’t be cancelled any more.");
    }
  });
  return load(id, ref);
}

/** Changes no stock and no money. Staff decide, and look at the pieces first. */
export async function requestReturn(actor, ref, { orderItemId, quantity, reason }) {
  const id = await findOrderId(actor, ref);
  await runInTransaction(async (tx) => {
    const order = await lockOrder(tx, id);
    const item = order.items.find((line) => line.id === orderItemId);
    if (!item) throw notFoundError("That piece is not part of this order.");
    if (!canReturn(order)) throw conflict("This order can’t be returned.");
    if (quantity > returnable(item)) {
      throw validationError(undefined, {
        details: [{ field: "quantity", message: `You can return up to ${returnable(item)} of this piece.` }],
      });
    }
    await tx.returnRequest.create({ data: { orderId: id, orderItemId, quantity, reason } });
    await logEvent(tx, order, "REQUEST", `Asked to return ${quantity} × ${item.name}`, byCustomer);
  });
  return load(id, ref);
}

/**
 * For someone who lost their private link. The answer is always the same, so it does not tell whether
 * an order or an address exists. The link goes to the address on the order and nowhere else.
 * `defer` runs the work after the answer, so its timing tells nothing either.
 */
export async function sendOrderLink({ number, email }, { defer }) {
  const delivery = deliveryMode();
  defer(async () => {
    const order = await getDatabase().order.findFirst({ where: { number, email } });
    if (!order) return;
    try {
      await deliver(orderLinkMessage(order.email, order.number, privateOrderUrl(order.id)));
    } catch (error) {
      logger.error("Order link not sent", { orderId: order.id, error });
    }
  });
  return { delivery };
}
