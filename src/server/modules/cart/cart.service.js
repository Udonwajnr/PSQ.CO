import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { MAX_LINES, MAX_QUANTITY } from "@/lib/cart";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { plain } from "@/server/db/plain";
import { conflict, notFoundError, validationError } from "@/server/errors/app-error";
import { findSellable } from "@/server/modules/catalogue";

/*
 * An owner is `{ userId, token }`: who the session says is asking, and the secret from the visitor's
 * cookie. Neither ever comes from the request body, and every query starts from the owner's own cart,
 * so there is no way to name someone else's.
 *
 * Functions return `cookie`: a new secret to store in the browser, "clear", or null for no change.
 */

const GUEST_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
const hash = (token) => createHash("sha256").update(token).digest("hex");
const missingLine = () => notFoundError("That piece is no longer in your cart.");

const lockCart = (tx, id) => tx.$queryRaw`SELECT id FROM carts WHERE id = ${id}::uuid FOR UPDATE`;

const findGuestCart = (database, token) =>
  token
    ? database.cart.findFirst({
        where: { tokenHash: hash(token), expiresAt: { gt: new Date() } },
        select: { id: true },
      })
    : null;

/**
 * Finds the caller's cart, and makes one when `create` is set. Someone who has just signed in still
 * has a visitor's cookie: that cart is moved into their account here, whichever way they signed in.
 */
export async function openCart({ userId, token }, { create = false } = {}) {
  const database = getDatabase();
  const guest = await findGuestCart(database, token);
  if (!userId) {
    if (guest || !create) return { cartId: guest?.id ?? null, cookie: null };
    const secret = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + GUEST_DAYS * DAY);
    const cart = await database.cart.create({ data: { tokenHash: hash(secret), expiresAt } });
    return { cartId: cart.id, cookie: secret };
  }

  const cookie = token ? "clear" : null;
  if (!guest) {
    const own = await database.cart.findUnique({ where: { userId }, select: { id: true } });
    if (own || !create) return { cartId: own?.id ?? null, cookie };
  }
  await database.cart.createMany({ data: { userId }, skipDuplicates: true });
  const { id } = await database.cart.findUniqueOrThrow({ where: { userId } });
  if (guest) await merge(guest.id, id);
  return { cartId: id, cookie };
}

/** The same piece in both carts becomes one line. Quantities add up, to the limit per piece. */
async function merge(guestId, cartId) {
  await runInTransaction(async (tx) => {
    const [guest] = await lockCart(tx, guestId);
    if (!guest) return; // Another request moved it a moment ago.
    await lockCart(tx, cartId);
    await tx.$executeRaw`
      INSERT INTO cart_items (id, "cartId", "productId", "variantId", quantity, "seenName", "seenPrice", "updatedAt")
      SELECT id, ${cartId}::uuid, "productId", "variantId", quantity, "seenName", "seenPrice", now()
      FROM (
        SELECT gen_random_uuid() AS id, g."productId", g."variantId", g.quantity, g."seenName", g."seenPrice",
          (SELECT count(*) FROM cart_items WHERE "cartId" = ${cartId}::uuid)
            + count(*) FILTER (WHERE own.id IS NULL) OVER (ORDER BY g."createdAt", g.id) AS lines,
          own.id IS NOT NULL AS known
        FROM cart_items g
        LEFT JOIN cart_items own ON own."cartId" = ${cartId}::uuid AND own."variantId" = g."variantId"
        WHERE g."cartId" = ${guestId}::uuid AND g."variantId" IS NOT NULL
      ) incoming
      WHERE known OR lines <= ${MAX_LINES}
      ON CONFLICT ("cartId", "variantId") DO UPDATE
        SET quantity = least(${MAX_QUANTITY}, cart_items.quantity + excluded.quantity), "updatedAt" = now()`;
    await tx.cart.delete({ where: { id: guestId } });
  });
}

const EMPTY = { lines: [], count: 0, subtotal: 0, ready: false };

const readItems = (database, cartId) =>
  database.cartItem.findMany({ where: { cartId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });

/**
 * The cart with today's names, prices and stock. Nothing is changed or dropped behind the customer's
 * back: a line that cannot be bought says so in `problem`, and is not counted in the subtotal.
 */
async function describe(cartId, database = getDatabase()) {
  if (!cartId) return { cart: EMPTY, sellable: new Map() };
  const items = plain(await readItems(database, cartId));
  const sellable = await findSellable(
    items.flatMap(({ variantId }) => variantId ?? []),
    database,
  );
  const lines = items.map((item) => {
    const piece = sellable.get(item.variantId);
    if (!piece) {
      return { id: item.id, name: item.seenName, quantity: item.quantity, problem: "unavailable" };
    }
    const available = Math.min(Math.max(piece.available, 0), MAX_QUANTITY);
    const problem = available < 1 ? "sold-out" : available < item.quantity ? "too-many" : null;
    return {
      id: item.id,
      productId: piece.productId,
      variantId: piece.variantId,
      slug: piece.slug,
      name: piece.name,
      variantLabel: piece.variantLabel,
      variantName: piece.variantName,
      image: piece.image,
      quantity: item.quantity,
      available,
      price: piece.price,
      compareAt: piece.compareAt,
      /** The price the customer last saw, when it has changed since. */
      priceWas: item.seenPrice === piece.price ? null : item.seenPrice,
      lineTotal: piece.price * item.quantity,
      problem,
    };
  });
  const good = lines.filter(({ problem }) => problem === null);
  const cart = {
    lines,
    count: lines.reduce((total, { quantity }) => total + quantity, 0),
    subtotal: good.reduce((total, { lineTotal }) => total + lineTotal, 0),
    /** Everything in it can be bought. */
    ready: lines.length > 0 && good.length === lines.length,
  };
  return { cart, sellable };
}

export async function viewCart(owner) {
  const { cartId, cookie } = await openCart(owner);
  return { cart: (await describe(cartId)).cart, cookie };
}

/** `added` can be lower than asked for, or 0, when the cart already holds all there is. */
export async function addToCart(owner, { productId, variantId, quantity }) {
  const piece = (await findSellable([variantId])).get(variantId);
  if (!piece || piece.productId !== productId) throw notFoundError("This piece is no longer sold.");
  if (piece.available < 1) throw conflict(`${piece.name} has just sold out.`);

  const { cartId, cookie } = await openCart(owner, { create: true });
  const added = await runInTransaction(async (tx) => {
    const [cart] = await lockCart(tx, cartId);
    if (!cart) throw conflict();
    const line = await tx.cartItem.findUnique({ where: { cartId_variantId: { cartId, variantId } } });
    if (!line && (await tx.cartItem.count({ where: { cartId } })) >= MAX_LINES) {
      throw conflict(`A cart holds up to ${MAX_LINES} different pieces. Remove one first.`);
    }
    const before = line?.quantity ?? 0;
    const after = Math.max(before, Math.min(before + quantity, piece.available, MAX_QUANTITY));
    const data = { quantity: after, seenName: piece.name, seenPrice: piece.price };
    if (line) await tx.cartItem.update({ where: { id: line.id }, data });
    else await tx.cartItem.create({ data: { ...data, cartId, productId, variantId } });
    return after - before;
  });
  return { cart: (await describe(cartId)).cart, added, cookie };
}

export async function changeQuantity(owner, id, { quantity }) {
  const { cartId, cookie } = await openCart(owner);
  const line = cartId && (await getDatabase().cartItem.findFirst({ where: { id, cartId } }));
  if (!line) throw missingLine();
  const piece = (await findSellable([line.variantId].filter(Boolean))).get(line.variantId);
  if (!piece) throw conflict(`${line.seenName} is no longer sold. Remove it to go on.`);
  if (quantity > piece.available) {
    const message = piece.available < 1 ? "This piece has sold out." : `Only ${piece.available} left.`;
    throw validationError(message, { details: [{ field: "quantity", message }] });
  }
  // The new price is on the screen by now, so it becomes the one last seen.
  const { count } = await getDatabase().cartItem.updateMany({
    where: { id, cartId },
    data: { quantity, seenName: piece.name, seenPrice: piece.price },
  });
  if (count === 0) throw missingLine();
  return { cart: (await describe(cartId)).cart, cookie };
}

/** Removing what is already gone is fine: the result is what was asked for. */
export async function removeFromCart(owner, id) {
  const { cartId, cookie } = await openCart(owner);
  if (cartId) await getDatabase().cartItem.deleteMany({ where: { id, cartId } });
  return { cart: (await describe(cartId)).cart, cookie };
}

export async function clearCart(owner) {
  const { cartId, cookie } = await openCart(owner);
  if (cartId) await getDatabase().cartItem.deleteMany({ where: { cartId } });
  return { cart: EMPTY, cookie };
}

/**
 * For placing an order, inside its transaction. Locks the cart, so a second press waits and then finds
 * it empty. `empty()` belongs in the same transaction.
 */
export async function takeCart(tx, cartId) {
  await lockCart(tx, cartId);
  const { cart, sellable } = await describe(cartId, tx);
  return { cart, sellable, empty: () => tx.cartItem.deleteMany({ where: { cartId } }) };
}

/** For `npm run db:cleanup`. */
export const deleteExpiredCarts = async () =>
  (await getDatabase().cart.deleteMany({ where: { expiresAt: { lt: new Date() } } })).count;
