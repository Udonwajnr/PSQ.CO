import "server-only";
import { availableOf, lockItems, lockItemsOfVariants, move } from "./ledger";

/*
 * Stock set aside for orders. Every function runs inside the caller's transaction, and the caller
 * must have locked the order first, so two requests for one order never run at the same time.
 * An order is handled as a whole: all of its lines are set aside, or none.
 */

const ACTIVE = ["HELD", "CONFIRMED"];

/**
 * `order` needs `id` and `items`. Returns the names of what is missing, so an empty list is success.
 * Doing it again changes nothing in the stock.
 */
async function reserve(tx, order, { status, expiresAt = null, reason, actor }) {
  const existing = await tx.stockReservation.findMany({ where: { orderId: order.id } });
  const active = new Set(
    existing.filter((row) => ACTIVE.includes(row.status)).map(({ orderItemId }) => orderItemId),
  );
  if (active.size > 0) {
    await tx.stockReservation.updateMany({
      where: { orderId: order.id, status: "HELD" },
      data: { status, expiresAt },
    });
  }
  const lines = order.items.filter(({ id }) => !active.has(id));
  if (lines.length === 0) return [];

  const items = await lockItemsOfVariants(
    tx,
    lines.flatMap(({ variantId }) => variantId ?? []),
  );
  const byVariant = new Map(items.map((item) => [item.variantId, item]));
  const missing = lines.filter(({ variantId, quantity }) => {
    const item = byVariant.get(variantId);
    return !item || availableOf(item) < quantity;
  });
  if (missing.length > 0)
    return missing.map(({ name, variantName }) => [name, variantName].filter(Boolean).join(", "));

  for (const line of lines) {
    const item = byVariant.get(line.variantId);
    const { quantity } = line;
    byVariant.set(
      line.variantId,
      await move(tx, item, "ORDER_RESERVED", quantity, { orderId: order.id, reason, actor }),
    );
    const data = { itemId: item.id, quantity, status, expiresAt };
    await tx.stockReservation.upsert({
      where: { orderItemId: line.id },
      create: { orderId: order.id, orderItemId: line.id, ...data },
      update: data,
    });
  }
  return [];
}

/** While the customer pays. */
export const holdStock = (tx, order, expiresAt) =>
  reserve(tx, order, { status: "HELD", expiresAt, reason: "Held while the customer pays" });

/** Once paid. Turns a hold into a firm one, or sets stock aside now if the hold had ended. */
export const confirmStock = (tx, order, actor = null) =>
  reserve(tx, order, { status: "CONFIRMED", reason: "Set aside for a paid order", actor });

async function finish(tx, orderId, { type, status, reason, actor }) {
  const rows = await tx.stockReservation.findMany({ where: { orderId, status: { in: ACTIVE } } });
  const items = new Map(
    (
      await lockItems(
        tx,
        rows.map(({ itemId }) => itemId),
      )
    ).map((item) => [item.id, item]),
  );
  for (const row of rows) {
    const { count } = await tx.stockReservation.updateMany({
      where: { id: row.id, status: { in: ACTIVE } },
      data: { status, expiresAt: null },
    });
    if (count === 0) continue;
    items.set(
      row.itemId,
      await move(tx, items.get(row.itemId), type, row.quantity, { orderId, reason, actor }),
    );
  }
  return rows.length;
}

/** Puts stock back on sale. Lines that shipped or were released already are left alone. */
export const releaseStock = (tx, orderId, { reason, actor = null }) =>
  finish(tx, orderId, { type: "ORDER_RESERVATION_RELEASED", status: "RELEASED", reason, actor });

/** The parcel left: the pieces are no longer in the store. */
export const fulfilStock = (tx, orderId, actor) =>
  finish(tx, orderId, { type: "ORDER_FULFILLED", status: "FULFILLED", reason: "Shipped", actor });

/** False when the variant is no longer sold, so there is nothing to add it back to. */
export async function restockReturn(tx, { orderId, variantId, quantity }, actor) {
  const [item] = variantId ? await lockItemsOfVariants(tx, [variantId]) : [];
  if (!item) return false;
  await move(tx, item, "RETURN_RESTOCKED", quantity, { orderId, reason: "Returned and resellable", actor });
  return true;
}
