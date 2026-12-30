import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, emptyDatabase, PASSWORD, signInAs } from "./support";
import {
  add,
  ADDRESS,
  cartOf,
  checkout,
  CONTACT,
  makeProduct,
  placedOrder,
  quote,
  send,
  stockOf,
  visitor,
} from "./store";

vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));
const { deliver, deferred } = vi.hoisted(() => ({ deliver: vi.fn(async () => {}), deferred: [] }));
vi.mock("@/server/integrations/email/delivery", () => ({
  deliver,
  canSendEmail: () => true,
  deliveryMode: () => "email",
}));
vi.mock("next/server", async (original) => ({
  ...(await original()),
  after: (work) => deferred.push(work()),
}));

beforeEach(async () => {
  await emptyDatabase();
  deliver.mockClear();
});
const customer = (email = "ada@example.com") => signInAs({ email, ip: "192.0.2.50" });

describe("cart", () => {
  it("keeps a visitor's cart behind a secret cookie, and stores only its hash", async () => {
    const [client, product] = [visitor(), await makeProduct({ stock: [5, 5] })];
    const first = await add(client, product, 2);
    expect(first).toMatchObject({ status: 201, data: { added: 2, cart: { count: 2, subtotal: 2_000_000 } } });
    expect(first.setCookies[0]).toMatch(/^store\.cart=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax/);
    await add(client, product, 1, 1);
    const cart = await cartOf(client);
    expect(cart.lines.map(({ variantName, quantity }) => [variantName, quantity])).toEqual([
      ["50", 2],
      ["51", 1],
    ]);
    const secret = client.cookies.get("store.cart");
    expect(JSON.stringify(await db.cart.findMany())).not.toContain(secret);
    expect((await cartOf(visitor())).lines).toEqual([]);
  });

  it("adds the same piece to its line, and stops at the limit and at the stock", async () => {
    const [client, product] = [visitor(), await makeProduct({ stock: [3, 50] })];
    await add(client, product, 2);
    expect((await add(client, product, 2)).data).toMatchObject({ added: 1, cart: { count: 3 } });
    expect((await add(client, product, 1)).data.added).toBe(0);
    await add(client, product, 9, 1);
    expect((await add(client, product, 9, 1)).data.added).toBe(1);
    expect((await cartOf(client)).lines).toHaveLength(2);
  });

  it("makes one line when the same piece is added many times at once", async () => {
    const [client, product] = [visitor(), await makeProduct({ stock: [50] })];
    await add(client, product, 1);
    await Promise.all(Array.from({ length: 6 }, () => add(client, product, 1)));
    expect((await cartOf(client)).lines).toMatchObject([{ quantity: 7 }]);
  });

  it("changes, removes and clears", async () => {
    const [client, product] = [visitor(), await makeProduct({ stock: [5, 5] })];
    await add(client, product, 1);
    await add(client, product, 1, 1);
    const [line, other] = (await cartOf(client)).lines;
    const change = (quantity, id = line.id) =>
      send(client, "PATCH", "cart/items/[id]", { params: { id }, body: { quantity } });
    expect((await change(4)).data.lines[0].quantity).toBe(4);
    expect(await change(6)).toMatchObject({ status: 422, error: { message: "Only 5 left." } });
    for (const quantity of [0, -1, 1.5, 11, "2"]) expect((await change(quantity)).status).toBe(422);
    expect((await change(1, crypto.randomUUID())).status).toBe(404);
    const removed = await send(client, "DELETE", "cart/items/[id]", { params: { id: other.id } });
    expect(removed.data.lines).toHaveLength(1);
    expect((await send(client, "DELETE", "cart")).data.lines).toEqual([]);
    expect((await cartOf(client)).lines).toEqual([]);
  });

  it("refuses what cannot be bought, and anything the browser has no say in", async () => {
    const client = visitor();
    const [product, draft, other] = [
      await makeProduct(),
      await makeProduct({ status: "draft" }),
      await makeProduct({ stock: [0] }),
    ];
    expect((await add(client, draft)).status).toBe(404);
    expect((await add(client, other)).status).toBe(409);
    expect((await add(client, { id: other.id, variants: product.variants })).status).toBe(404);
    const body = { productId: product.id, variantId: product.variants[0].id, quantity: 1 };
    for (const extra of [{ price: 1 }, { userId: crypto.randomUUID() }, { cartId: crypto.randomUUID() }]) {
      expect((await send(client, "POST", "cart/items", { body: { ...body, ...extra } })).status).toBe(422);
    }
    const missing = { ...body, variantId: crypto.randomUUID() };
    expect((await send(client, "POST", "cart/items", { body: missing })).status).toBe(404);
  });

  it("says when a price changed or a piece is gone, and never counts it silently", async () => {
    const client = visitor();
    const [a, b, c] = [await makeProduct(), await makeProduct(), await makeProduct({ stock: [5] })];
    await add(client, a);
    await add(client, b);
    await add(client, c, 4);
    await db.product.update({ where: { id: a.id }, data: { price: 1_200_000 } });
    await db.product.update({ where: { id: b.id }, data: { status: "archived" } });
    await db.inventoryItem.update({ where: { variantId: c.variants[0].id }, data: { onHand: 2 } });
    const cart = await cartOf(client);
    expect(cart.lines).toMatchObject([
      { price: 1_200_000, priceWas: 1_000_000, problem: null },
      { problem: "unavailable" },
      { problem: "too-many", available: 2 },
    ]);
    expect(cart).toMatchObject({ subtotal: 1_200_000, ready: false });
    await db.cartItem.deleteMany({ where: { variantId: c.variants[0].id } });
    await db.inventoryItem.deleteMany({ where: { variantId: "00000000-0000-7000-8000-000000000000" } });
    expect((await checkout(client)).status).toBe(409);
  });
});

describe("carts and accounts", () => {
  it("moves the visitor's cart into the account once, adding up without duplicates", async () => {
    const [a, b] = [await makeProduct({ stock: [50] }), await makeProduct({ stock: [50] })];
    const before = await customer();
    await add(before, a, 7);
    const guest = visitor();
    await add(guest, a, 6);
    await add(guest, b, 1);

    // The same browser signs in: it now has both cookies.
    const now = await customer();
    now.cookies.set("store.cart", guest.cookies.get("store.cart"));
    const [first, second] = await Promise.all([cartOf(now), cartOf(now)]);
    expect(first.lines.map(({ quantity }) => quantity).sort()).toEqual([1, 10]);
    expect(second.count).toBe(11);
    expect(now.cookies.has("store.cart")).toBe(false);
    expect(await db.cart.count()).toBe(1);
    expect((await cartOf(guest)).lines).toEqual([]);
    // On another device the same cart is there.
    expect((await cartOf(await customer())).count).toBe(11);
  });

  it("keeps customers out of each other's carts", async () => {
    const product = await makeProduct();
    const [ada, ben] = [await customer(), await customer("ben@example.com")];
    await add(ada, product, 1);
    await add(ben, product, 1);
    const [line] = (await cartOf(ada)).lines;
    const target = { params: { id: line.id } };
    expect((await send(ben, "PATCH", "cart/items/[id]", { ...target, body: { quantity: 5 } })).status).toBe(
      404,
    );
    await send(ben, "DELETE", "cart/items/[id]", target);
    expect((await cartOf(ada)).lines).toMatchObject([{ id: line.id, quantity: 1 }]);
  });

  it("deletes expired visitor carts only", async () => {
    const product = await makeProduct();
    const guest = visitor();
    await add(guest, product);
    await add(await customer(), product);
    await db.cart.updateMany({ where: { userId: null }, data: { expiresAt: new Date(0) } });
    expect((await cartOf(guest)).lines).toEqual([]);
    const { deleteExpiredCarts } = await import("@/server/modules/cart");
    expect(await deleteExpiredCarts()).toBe(1);
    expect(await db.cart.count()).toBe(1);
  });
});

describe("checkout", () => {
  it("works out delivery and totals from the address, on the server", async () => {
    const [client, product] = [visitor(), await makeProduct()];
    await add(client, product, 2);
    const lagos = (await quote(client)).data;
    expect(lagos).toMatchObject({ subtotal: 2_000_000, total: 2_350_000, delivery: { id: "lagos" } });
    const kano = (await quote(client, { state: "Kano" })).data;
    expect(kano.methods.map(({ id }) => id)).toEqual(["nationwide"]);
    expect(kano).toMatchObject({ delivery: null, agreement: null });
    expect((await quote(client, { country: "GH" })).data.methods).toEqual([]);
  });

  it("places a guest's order with copies of everything, and empties the cart", async () => {
    const [client, product] = [visitor(), await makeProduct({ price: 1_000_000, salePrice: 800_000 })];
    await add(client, product, 2);
    const { status, data } = await checkout(client);
    expect(status).toBe(201);
    expect(data).toEqual({
      number: expect.stringMatching(/^PSQ-[2-9A-HJ-NP-Z]{8}$/),
      key: expect.stringMatching(/^[\w-]{43}$/),
    });
    expect((await cartOf(client)).lines).toEqual([]);

    await db.product.update({
      where: { id: product.id },
      data: { name: "Renamed", price: 5, salePrice: null },
    });
    const order = await send(client, "GET", "orders/[ref]", { params: { ref: data.key } });
    expect(order.data).toMatchObject({
      status: "PENDING_PAYMENT",
      paymentStatus: "UNPAID",
      subtotal: 1_600_000,
      shippingFee: 350_000,
      total: 1_950_000,
      currency: "NGN",
      items: [
        { name: product.name, variantName: "50", quantity: 2, unitPrice: 800_000, listPrice: 1_000_000 },
      ],
      canPay: true,
    });
    const row = await db.order.findFirst();
    expect(row).toMatchObject({ userId: null, paidAt: null, stockStatus: "NONE" });
    expect(
      JSON.stringify(row, (_key, value) => (typeof value === "bigint" ? Number(value) : value)),
    ).not.toContain(data.key);
    // Nothing is set aside before someone starts to pay.
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 0 });
  });

  it("makes one order from a double click, and gives the same one for a repeat", async () => {
    const [client, product] = [visitor(), await makeProduct()];
    await add(client, product);
    const { agreement } = (await quote(client)).data;
    const same = { checkoutKey: crypto.randomUUID(), agreement };
    const answers = await Promise.all([1, 2, 3].map(() => checkout(client, same)));
    expect(new Set(answers.map(({ data }) => data?.number)).size).toBe(1);
    expect((await checkout(client, same)).data).toEqual(answers[0].data);
    expect(await db.order.count()).toBe(1);

    // Two different keys at once: the second finds an empty cart.
    await add(client, product);
    const again = (await quote(client)).data.agreement;
    const pair = await Promise.all([1, 2].map(() => checkout(client, { agreement: again })));
    expect(pair.map(({ status }) => status).sort()).toEqual([201, 409]);
    // Someone else cannot use a key to see an order.
    const stranger = visitor();
    await add(stranger, product);
    expect((await checkout(stranger, same)).status).toBe(409);
  });

  it("asks again when the price changed after the summary", async () => {
    const [client, product] = [visitor(), await makeProduct()];
    await add(client, product);
    const { agreement } = (await quote(client)).data;
    await db.product.update({ where: { id: product.id }, data: { price: 1_500_000 } });
    expect(await checkout(client, { agreement })).toMatchObject({ status: 409 });
    expect(await db.order.count()).toBe(0);
    expect((await checkout(client)).status).toBe(201);
    expect(Number((await db.order.findFirst()).total)).toBe(1_850_000);
  });

  it("refuses amounts, identities and bad details from the browser", async () => {
    const [client, product] = [visitor(), await makeProduct()];
    expect((await checkout(client)).status).toBe(409); // An empty cart.
    await add(client, product);
    for (const extra of [
      { total: 1 },
      { shippingFee: 0 },
      { userId: crypto.randomUUID() },
      { paymentStatus: "PAID" },
      { address: undefined },
      { address: { ...ADDRESS, street: " " } },
      { address: { ...ADDRESS, isDefault: true } },
      { contact: { ...CONTACT, email: "nope" } },
      { contact: { ...CONTACT, phone: "12" } },
      { deliveryMethod: "free" },
      { address: { ...ADDRESS, state: "Kano" } },
    ]) {
      expect((await checkout(client, extra)).status, JSON.stringify(extra)).toBe(422);
    }
    expect(await db.order.count()).toBe(0);
  });

  it("lets a customer use their own saved address and nobody else's", async () => {
    const product = await makeProduct();
    const [ada, ben] = [await customer(), await customer("ben@example.com")];
    const { data: home } = await send(ada, "POST", "account/addresses", { body: ADDRESS });
    await add(ada, product);
    await add(ben, product);
    const mine = { address: undefined, addressId: home.id };
    expect((await checkout(ben, mine)).status).toBe(404);
    expect((await quote(ben, { addressId: home.id })).status).toBe(404);
    expect((await quote(visitor(), { addressId: home.id })).status).toBe(401);
    expect((await checkout(ada, mine)).status).toBe(201);
    await send(ada, "PATCH", "account/addresses/[id]", { params: { id: home.id }, body: { city: "Ikeja" } });
    expect((await db.order.findFirst()).address).toMatchObject({ city: "Lagos Island" });
    expect(await db.order.findFirst()).toMatchObject({ userId: ada.id });
  });

  it("saves a new address when asked", async () => {
    const [ada, product] = [await customer(), await makeProduct()];
    await add(ada, product);
    expect((await checkout(ada, { saveAddress: true })).status).toBe(201);
    expect(await db.address.count({ where: { userId: ada.id } })).toBe(1);
  });
});

describe("a customer's orders", () => {
  const read = (client, ref) => send(client, "GET", "orders/[ref]", { params: { ref } });

  it("open for their owner only; the number alone opens nothing", async () => {
    const product = await makeProduct();
    const ada = await customer();
    const order = await placedOrder([[product, 1]], ada);
    const ben = await customer("ben@example.com");
    expect((await read(ada, order.number)).status).toBe(200);
    expect((await read(ben, order.number)).status).toBe(404);
    expect((await read(visitor(), order.number)).status).toBe(404);
    expect((await read(visitor(), order.key)).status).toBe(200);
    expect((await read(visitor(), "A".repeat(43))).status).toBe(404);
    expect((await read(visitor(), "x")).status).toBe(404);
    expect((await send(ada, "GET", "orders")).data.items).toMatchObject([{ number: order.number }]);
    expect((await send(ben, "GET", "orders")).data.items).toEqual([]);
    expect((await send(visitor(), "GET", "orders")).status).toBe(401);
  });

  it("can be cancelled before they are paid, once", async () => {
    const order = await placedOrder([[await makeProduct(), 1]]);
    const cancel = () =>
      send(order.client, "POST", "orders/[ref]/cancel", { params: { ref: order.key }, body: {} });
    expect((await cancel()).data).toMatchObject({ status: "CANCELLED", canPay: false, canCancel: false });
    expect((await cancel()).status).toBe(409);
  });

  it("stay when the account is deleted, without a link to it", async () => {
    const ada = await customer();
    const order = await placedOrder([[await makeProduct(), 1]], ada);
    await add(ada, await makeProduct());
    expect((await send(ada, "DELETE", "account", { body: { password: PASSWORD } })).error).toBeUndefined();
    expect(await db.order.findUnique({ where: { id: order.id } })).toMatchObject({ userId: null });
    expect(await db.cart.count()).toBe(0);
    expect((await read(visitor(), order.key)).status).toBe(200);
  });

  it("send their private link to the address on the order, and tell a stranger nothing", async () => {
    const order = await placedOrder([[await makeProduct(), 1]]);
    const ask = (number, email) => send(visitor(), "POST", "orders/find", { body: { number, email } });
    const right = await ask(order.number.toLowerCase(), "ADA@example.com");
    const wrong = await ask(order.number, "ben@example.com");
    await Promise.all(deferred);
    expect(wrong).toMatchObject({ status: right.status, data: right.data });
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver.mock.calls[0][0]).toMatchObject({ to: "ada@example.com" });
    expect(deliver.mock.calls[0][0].text).toContain(`/order/${order.key}`);
  });
});
