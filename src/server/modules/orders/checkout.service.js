import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { siteConfig } from "@/config/site";
import { PAY_WITHIN_HOURS } from "@/config/order-policy";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { uniqueViolation } from "@/server/db/errors";
import { conflict, validationError } from "@/server/errors/app-error";
import { logger } from "@/server/logging/logger";
import { createAddress, getAddress } from "@/server/modules/addresses";
import { openCart, takeCart } from "@/server/modules/cart";
import { quoteDelivery } from "@/lib/delivery-rates";
import { queueNotification } from "@/server/modules/notifications";
import { accessKey, hashKey } from "@/server/security/order-key";
import { newOrderNumber } from "./order.access";
import { byCustomer, logEvent } from "./order.state";

/*
 * From cart to order. The browser says who, where and which delivery method. Every amount is worked
 * out here from the database, twice: for the summary, and again when the order is placed.
 */

const problemWith = (field, message) => validationError(undefined, { details: [{ field, message }] });

/** What the customer agrees to, as a fingerprint. If anything in it changes, they see a new summary. */
const fingerprint = ({ lines, delivery, total }) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        lines.map(({ variantId, quantity, price }) => [variantId, quantity, price]),
        delivery?.id,
        delivery?.fee,
        total,
      ]),
    )
    .digest("hex");

function summarise(cart, destination, methodId) {
  const methods = destination ? quoteDelivery(destination, cart.subtotal) : [];
  const delivery = methods.find(({ id }) => id === methodId) ?? null;
  const total = cart.subtotal + (delivery?.fee ?? 0);
  const summary = { lines: cart.lines, ready: cart.ready, subtotal: cart.subtotal, methods, delivery, total };
  return { ...summary, agreement: cart.ready && delivery ? fingerprint(summary) : null };
}

export async function quoteCheckout(owner, { country, state, addressId, deliveryMethod }) {
  const { cartId, cookie } = await openCart(owner);
  const saved = addressId ? await getAddress(owner.actor, addressId) : null;
  const destination = saved ?? (country ? { country, state } : null);
  const { cart } = await takeCartToRead(cartId);
  return {
    summary: { ...summarise(cart, destination, deliveryMethod), currency: siteConfig.currency },
    cookie,
  };
}

const EMPTY = { lines: [], ready: false, subtotal: 0 };
const takeCartToRead = (cartId) =>
  cartId ? runInTransaction((tx) => takeCart(tx, cartId)) : { cart: EMPTY };

const receipt = (order) => ({ number: order.number, key: accessKey(order.id) });

/** Pressing "Place order" twice, or a lost answer: the same order comes back. */
async function findRepeat(database, { checkoutKey }, { cartId, userId }) {
  const order = await database.order.findUnique({ where: { checkoutKey } });
  if (!order) return null;
  // The key is random, but it is still only honoured for the cart or account that used it.
  if (order.cartId !== cartId && (!userId || order.userId !== userId)) throw conflict();
  return receipt(order);
}

export async function placeOrder(owner, input) {
  const { cartId, cookie } = await openCart(owner);
  const caller = { cartId, userId: owner.userId };
  const repeat = await findRepeat(getDatabase(), input, caller);
  if (repeat) return { order: repeat, cookie };
  if (!cartId) throw conflict("Your cart is empty.");

  // Someone else's saved address is simply not found.
  const address = input.addressId ? await getAddress(owner.actor, input.addressId) : input.address;
  const order = await createOnce(() => create(owner, cartId, address, input)).catch(async (error) => {
    // Two presses at the same moment: the second one found the cart empty or the key taken.
    const twin = await findRepeat(getDatabase(), input, caller);
    if (twin) return twin;
    throw error;
  });
  if (input.saveAddress && input.address && owner.actor) {
    await createAddress(owner.actor, input.address).catch((error) =>
      logger.warn("Address not saved after an order", { code: error.code }),
    );
  }
  return { order, cookie };
}

/** Two random order numbers can be the same, once in a very long while. */
async function createOnce(work) {
  try {
    return await work();
  } catch (error) {
    if (!uniqueViolation(error)?.includes("number")) throw error;
    return work();
  }
}

async function create(owner, cartId, address, input) {
  const order = await runInTransaction(async (tx) => {
    const { cart, sellable, empty } = await takeCart(tx, cartId);
    if (cart.lines.length === 0) throw conflict("Your cart is empty.");
    if (!cart.ready) throw conflict("Something in your cart can’t be bought any more. Check your cart.");
    const summary = summarise(cart, address, input.deliveryMethod);
    if (!summary.delivery) throw problemWith("deliveryMethod", "This method doesn’t reach your address.");
    if (summary.agreement !== input.agreement) {
      throw conflict("A price or delivery fee has changed. Look at the new total, then place your order.");
    }

    const { contact } = input;
    const number = newOrderNumber();
    const { recipientName, phone, street, streetExtra, city, state, postalCode, country } = address;
    const id = randomUUID();
    const created = await tx.order.create({
      data: {
        id,
        number,
        accessHash: hashKey(accessKey(id)),
        checkoutKey: input.checkoutKey,
        cartId,
        userId: owner.userId,
        ...contact,
        address: { recipientName, phone, street, streetExtra, city, state, postalCode, country },
        searchText: ` ${contact.firstName} ${contact.lastName} ${contact.email} ${number}`.toLowerCase(),
        deliveryMethod: summary.delivery.id,
        deliveryName: summary.delivery.name,
        deliveryEstimate: summary.delivery.estimate,
        currency: siteConfig.currency,
        subtotal: summary.subtotal,
        shippingFee: summary.delivery.fee,
        total: summary.total,
        payBefore: new Date(Date.now() + PAY_WITHIN_HOURS * 60 * 60 * 1000),
        items: {
          create: cart.lines.map((line, position) => {
            const piece = sellable.get(line.variantId);
            return {
              position,
              productId: piece.productId,
              variantId: piece.variantId,
              name: piece.name,
              variantName: piece.variantName,
              sku: piece.sku,
              categoryName: piece.categoryName,
              image: piece.image?.url ?? null,
              quantity: line.quantity,
              listPrice: piece.compareAt ?? piece.price,
              unitPrice: piece.price,
              lineTotal: line.lineTotal,
            };
          }),
        },
      },
    });
    await logEvent(tx, created, "STATUS", "Order placed", byCustomer, { to: "PENDING_PAYMENT" });
    await queueNotification(tx, { orderId: id, kind: "ORDER_PLACED", key: id });
    await empty();
    return created;
  });
  logger.info("Order placed", { orderId: order.id, number: order.number });
  return receipt(order);
}
