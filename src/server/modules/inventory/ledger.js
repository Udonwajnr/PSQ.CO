import "server-only";
import { conflict } from "@/server/errors/app-error";
import { signature } from "@/server/modules/audit";

/*
 * The only code that changes a stock figure. Every change locks the item, writes the new figures and
 * adds a line to the history, all in the caller's transaction. The database refuses negative stock
 * and edits to the history by itself too.
 */

/** How one piece changes [on hand, reserved]. */
const EFFECTS = {
  INITIAL_STOCK: [1, 0],
  STOCK_RECEIVED: [1, 0],
  STOCK_ADJUSTMENT_INCREASE: [1, 0],
  STOCK_ADJUSTMENT_DECREASE: [-1, 0],
  ORDER_RESERVED: [0, 1],
  ORDER_RESERVATION_RELEASED: [0, -1],
  ORDER_FULFILLED: [-1, -1],
  RETURN_RESTOCKED: [1, 0],
  DAMAGED_STOCK: [-1, 0],
  LOST_STOCK: [-1, 0],
};

export const availableOf = ({ onHand, reserved }) => onHand - reserved;

/**
 * Locks items until the transaction ends. Always in the same order, so two orders for the same
 * pieces wait for each other instead of blocking each other for good.
 */
export const lockItems = (tx, ids) => tx.$queryRaw`
  SELECT id, "variantId", sku, "onHand", reserved, "reorderThreshold" FROM inventory_items
  WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;

export const lockItemsOfVariants = (tx, variantIds) => tx.$queryRaw`
  SELECT id, "variantId", sku, "onHand", reserved, "reorderThreshold" FROM inventory_items
  WHERE "variantId" = ANY(${variantIds}::uuid[]) ORDER BY id FOR UPDATE`;

/** `item` must be locked. Returns it with its new figures. `actor` is null when the system acts. */
export async function move(tx, item, type, quantity, { orderId = null, reason = "", actor = null } = {}) {
  const [hand, held] = EFFECTS[type];
  const onHand = item.onHand + hand * quantity;
  const reserved = item.reserved + held * quantity;
  if (reserved < 0 || onHand < reserved) {
    const left = availableOf(item);
    throw conflict(
      `Only ${left} of ${item.sku} ${left === 1 ? "is" : "are"} free: ${item.reserved} of ${item.onHand} ${item.reserved === 1 ? "is" : "are"} set aside for orders.`,
    );
  }
  await tx.inventoryItem.update({ where: { id: item.id }, data: { onHand, reserved } });
  await tx.inventoryMovement.create({
    data: {
      itemId: item.id,
      type,
      quantity,
      onHandBefore: item.onHand,
      onHandAfter: onHand,
      reservedBefore: item.reserved,
      reservedAfter: reserved,
      orderId,
      reason,
      ...(await signature(tx, actor)),
    },
  });
  return { ...item, onHand, reserved };
}

/** For a variant that was just created. */
export async function openItem(tx, { id: variantId, sku }, quantity, actor) {
  const item = await tx.inventoryItem.create({ data: { variantId, sku } });
  if (quantity > 0) {
    await move(tx, item, "INITIAL_STOCK", quantity, { reason: "Entered with the new product", actor });
  }
}

/** Before a variant is deleted: writes off what is left. Its history stays. */
export async function retireItem(tx, variantId, actor) {
  const [item] = await lockItemsOfVariants(tx, [variantId]);
  if (!item) return;
  if (item.reserved > 0) {
    throw conflict(`${item.sku} is set aside for an order, so it can’t be removed yet.`);
  }
  if (item.onHand > 0) {
    await move(tx, item, "STOCK_ADJUSTMENT_DECREASE", item.onHand, {
      reason: "The variant was removed from its product",
      actor,
    });
  }
}
