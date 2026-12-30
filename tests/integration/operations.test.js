import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emptyDatabase } from "./support";
import {
  charge,
  checkPayment,
  fakePaystack,
  lastReference,
  makeParcel,
  makeProduct,
  moveParcel,
  paidOrder,
  placedOrder,
  SECRET,
  send,
  staff,
  startPayment,
  stockOf,
  visitor,
  webhook,
  WEBHOOK_SECRET,
} from "./store";

vi.stubEnv("PAYSTACK_SECRET_KEY", SECRET);
vi.stubEnv("PAYSTACK_WEBHOOK_SECRET", WEBHOOK_SECRET);
vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

const ALL = [
  "orders.read",
  "orders.update",
  "orders.fulfil",
  "orders.cancel",
  "returns.read",
  "returns.manage",
  "inventory.read",
  "inventory.receive",
  "inventory.update",
  "inventory.adjust",
  "inventory.history.read",
];
let paystack;
let product;
let boss;
beforeEach(async () => {
  await emptyDatabase();
  paystack = fakePaystack();
  product = await makeProduct({ stock: [5, 5] });
  boss = await staff(ALL);
});
afterEach(() => vi.unstubAllGlobals());

const act = (client, order, path, body, method = "POST") =>
  send(client, method, `admin/orders/[id]/${path}`, { params: { id: order.id }, body });
const move = (order, to, rest = {}, client = boss) => act(client, order, "move", { to, ...rest });
const read = (order, client = boss) => send(client, "GET", "admin/orders/[id]", { params: { id: order.id } });
async function delivered(lines) {
  const order = await paidOrder(paystack, lines);
  for (const step of [move(order, "PROCESSING")]) expect((await step).error).toBeUndefined();
  await move(order, "READY_FOR_SHIPMENT");
  const { data } = await makeParcel(boss, order);
  await moveParcel(boss, data.shipments[0].id, "PICKED_UP");
  const done = await moveParcel(boss, data.shipments[0].id, "DELIVERED");
  expect(done.data.status).toBe("DELIVERED");
  return order;
}

describe("an order's way through the store", () => {
  it("goes from paid to delivered, and takes the stock when it ships", async () => {
    const order = await paidOrder(paystack, [[product, 2]]);
    expect((await move(order, "PROCESSING")).data.status).toBe("PROCESSING");
    expect((await move(order, "READY_FOR_SHIPMENT")).data.status).toBe("READY_FOR_SHIPMENT");
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 2 });
    const made = await makeParcel(boss, order, {
      trackingNumber: "T-1",
      trackingUrl: "https://courier.example/T-1",
      estimatedDelivery: "2027-01-05",
    });
    // A parcel that is only made changes nothing about the order.
    expect(made).toMatchObject({ status: 201, data: { status: "READY_FOR_SHIPMENT" } });
    const parcel = made.data.shipments[0].id;
    const shipped = await moveParcel(boss, parcel, "PICKED_UP");
    expect(shipped.data).toMatchObject({
      status: "SHIPPED",
      stockStatus: "FULFILLED",
      paymentStatus: "PAID",
      shipments: [{ carrier: "Test courier", trackingNumber: "T-1", estimatedDelivery: "2027-01-05" }],
    });
    expect(await stockOf(product)).toEqual({ onHand: 3, reserved: 0 });
    const { data } = await moveParcel(boss, parcel, "DELIVERED");
    expect(data.shipments[0].deliveredAt).not.toBeNull();
    expect(
      data.events
        .filter(({ kind }) => kind === "STATUS")
        .map(({ from, to, actorKind }) => [from, to, actorKind]),
    ).toEqual([
      [null, "PENDING_PAYMENT", "CUSTOMER"],
      ["PENDING_PAYMENT", "CONFIRMED", "SYSTEM"],
      ["CONFIRMED", "PROCESSING", "STAFF"],
      ["PROCESSING", "READY_FOR_SHIPMENT", "STAFF"],
      ["READY_FOR_SHIPMENT", "SHIPPED", "STAFF"],
      ["SHIPPED", "DELIVERED", "STAFF"],
    ]);
    expect(data.events.at(-1).actorName).toBe("Test Person");
    expect(data.movements.map(({ type, quantity }) => [type, quantity])).toEqual([
      ["ORDER_RESERVED", 2],
      ["ORDER_FULFILLED", 2],
    ]);
    // The customer sees the parcel, and none of the inside.
    const seen = await send(order.client, "GET", "orders/[ref]", { params: { ref: order.key } });
    expect(seen.data).toMatchObject({ status: "DELIVERED", parcels: [{ trackingNumber: "T-1" }] });
    expect(seen.data).not.toHaveProperty("id");
  });

  it("cannot skip a step, go back, or run a step twice", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    expect((await move(order, "READY_FOR_SHIPMENT")).status).toBe(409);
    expect((await makeParcel(boss, order)).status).toBe(409);
    for (const to of ["CONFIRMED", "SHIPPED", "DELIVERED"]) expect((await move(order, to)).status).toBe(422);
    const twice = await Promise.all([move(order, "PROCESSING"), move(order, "PROCESSING")]);
    expect(twice.map(({ status }) => status).sort()).toEqual([200, 409]);
    await move(order, "READY_FOR_SHIPMENT");
    const made = await Promise.all([1, 2, 3].map(() => makeParcel(boss, order)));
    expect(made.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    const { id } = await db.shipment.findFirst();
    const shipped = await Promise.all([1, 2, 3].map(() => moveParcel(boss, id, "PICKED_UP")));
    expect(shipped.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
    expect(await stockOf(product)).toEqual({ onHand: 4, reserved: 0 });
    expect((await move(order, "PROCESSING")).status).toBe(409);
  });

  it("does not start before the money is there, whatever staff press", async () => {
    const order = await placedOrder([[product, 1]]);
    for (const to of ["PROCESSING", "READY_FOR_SHIPMENT"]) expect((await move(order, to)).status).toBe(409);
    expect((await makeParcel(boss, order)).status).toBe(409);
    // And the database refuses it by itself.
    await expect(
      db.order.update({ where: { id: order.id }, data: { status: "DELIVERED" } }),
    ).rejects.toThrow();
  });

  it("stops when the money goes back", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    paystack.set(await lastReference(order), { status: "reversed" });
    await act(boss, order, "payments/check");
    expect(await move(order, "PROCESSING")).toMatchObject({ status: 409 });
  });

  it("waits for stock that was short, then goes on", async () => {
    const order = await placedOrder([[product, 5]]);
    await startPayment(order);
    await db.$executeRaw`UPDATE stock_reservations SET status = 'RELEASED', "expiresAt" = NULL`;
    await db.$executeRaw`UPDATE inventory_items SET reserved = 0, "onHand" = 3`;
    paystack.pay(await lastReference(order));
    await checkPayment(order);
    expect(await move(order, "PROCESSING")).toMatchObject({ status: 409 });
    expect((await act(boss, order, "stock")).status).toBe(409);
    const list = await send(boss, "GET", "admin/orders", { query: { attention: "true", stock: "SHORT" } });
    expect(list.data.items).toMatchObject([{ number: order.number, needsAttention: true }]);
    const item = await db.inventoryItem.findUnique({ where: { variantId: product.variants[0].id } });
    await send(boss, "POST", "admin/inventory/[id]/receive", {
      params: { id: item.id },
      body: { quantity: 4, reason: "New delivery" },
    });
    const fixed = await act(boss, order, "stock");
    expect(fixed.data).toMatchObject({
      stockStatus: "RESERVED",
      exceptions: [{ resolution: "Stock was set aside" }],
    });
    expect(await stockOf(product)).toEqual({ onHand: 7, reserved: 5 });
    expect((await act(boss, order, "stock")).status).toBe(409);
    expect((await move(order, "PROCESSING")).status).toBe(200);
  });
});

describe("cancelling", () => {
  it("puts the stock back once, asks for a refund and never claims one was sent", async () => {
    const order = await paidOrder(paystack, [[product, 2]]);
    expect((await act(boss, order, "cancel", { reason: " " })).status).toBe(422);
    const answers = await Promise.all([1, 2].map(() => act(boss, order, "cancel", { reason: "Damaged" })));
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    const { data } = await read(order);
    expect(data).toMatchObject({
      status: "CANCELLED",
      paymentStatus: "PAID",
      refundStatus: "REQUIRED",
      cancelReason: "Damaged",
    });
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 0 });
    // Only Paystack's word makes it a refund.
    paystack.set(await lastReference(order), { status: "reversed" });
    await webhook({ event: "refund.processed", data: { transaction_reference: await lastReference(order) } });
    expect((await read(order)).data).toMatchObject({
      paymentStatus: "REVERSED",
      refundStatus: "REFUNDED",
      exceptions: [],
    });
  });

  it("is refused once the parcel has left", async () => {
    const order = await delivered([[product, 1]]);
    expect((await act(boss, order, "cancel", { reason: "Late" })).status).toBe(409);
    expect(
      (await send(order.client, "POST", "orders/[ref]/cancel", { params: { ref: order.key }, body: {} }))
        .status,
    ).toBe(409);
  });

  it("of a paid order is a request that staff answer", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    const ask = () =>
      send(order.client, "POST", "orders/[ref]/cancel", {
        params: { ref: order.key },
        body: { reason: "Changed my mind" },
      });
    expect((await ask()).data).toMatchObject({
      status: "CONFIRMED",
      cancelRequestedAt: expect.any(String),
      canAskToCancel: false,
    });
    expect((await ask()).status).toBe(409);
    expect((await read(order)).data.cancelRequest).toMatchObject({ reason: "Changed my mind" });
    await act(boss, order, "cancel-request", { reason: "Already packed" }, "DELETE");
    expect((await read(order)).data).toMatchObject({ cancelRequest: null, status: "CONFIRMED" });
  });
});

describe("returns", () => {
  const ask = (order, quantity, client = order.client) =>
    db.orderItem.findFirst({ where: { orderId: order.id } }).then(({ id }) =>
      send(client, "POST", "orders/[ref]/returns", {
        params: { ref: order.key },
        body: { orderItemId: id, quantity, reason: "Too small" },
      }),
    );
  const decide = (id, body, client = boss) =>
    send(client, "POST", "admin/returns/[id]", { params: { id }, body });

  it("add stock only after someone found the pieces fit to sell", async () => {
    const order = await delivered([[product, 3]]);
    expect((await ask(order, 2)).status).toBe(200);
    expect(await ask(order, 2)).toMatchObject({ status: 422 }); // Only one is left to return.
    const [request] = (await send(boss, "GET", "admin/returns")).data.items;
    expect(await stockOf(product)).toEqual({ onHand: 2, reserved: 0 });
    expect((await decide(request.id, { action: "inspect", inspection: "RESELLABLE" })).status).toBe(409);
    await decide(request.id, { action: "approve" });
    expect(await stockOf(product)).toEqual({ onHand: 2, reserved: 0 });
    const checks = await Promise.all(
      [1, 2].map(() => decide(request.id, { action: "inspect", inspection: "RESELLABLE" })),
    );
    expect(checks.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await stockOf(product)).toEqual({ onHand: 4, reserved: 0 });
    // Money is another matter.
    expect((await read(order)).data).toMatchObject({ paymentStatus: "PAID", refundStatus: "NONE" });
  });

  it("add nothing when the pieces cannot be sold again, or were refused", async () => {
    const order = await delivered([[product, 2]]);
    await ask(order, 1);
    await ask(order, 1);
    const [a, b] = (await send(boss, "GET", "admin/returns")).data.items;
    await decide(a.id, { action: "approve" });
    expect((await decide(a.id, { action: "inspect", inspection: "NOT_RESELLABLE" })).data).toMatchObject({
      restocked: false,
    });
    expect((await decide(b.id, { action: "reject" })).status).toBe(422); // Needs a reason.
    await decide(b.id, { action: "reject", staffNote: "Worn" });
    expect(await stockOf(product)).toEqual({ onHand: 3, reserved: 0 });
    const seen = await send(order.client, "GET", "orders/[ref]", { params: { ref: order.key } });
    expect(seen.text).not.toContain("Worn");
  });

  it("are only for delivered orders, and only for a while", async () => {
    const paid = await paidOrder(paystack, [[product, 1]]);
    expect((await ask(paid, 1)).status).toBe(409);
    const order = await delivered([[product, 1]]);
    expect((await ask({ ...order, key: paid.key }, 1)).status).toBe(404); // Another order's piece.
    await db.order.update({ where: { id: order.id }, data: { deliveredAt: new Date("2020-01-01") } });
    expect((await ask(order, 1)).status).toBe(409);
  });
});

describe("the list of orders", () => {
  it("searches, filters, sorts and pages in the database", async () => {
    const [a, b, c] = [
      await paidOrder(paystack, [[product, 1]]),
      await placedOrder([[product, 2]]),
      await placedOrder([[product, 1]]),
    ];
    await db.order.update({
      where: { id: b.id },
      data: { searchText: ` ben ola ben@example.com ${b.number}`.toLowerCase() },
    });
    await db.order.update({
      where: { id: c.id },
      data: { createdAt: new Date("2026-01-31T23:30:00+01:00") },
    });
    const numbers = async (query) =>
      (await send(boss, "GET", "admin/orders", { query })).data.items.map(({ number }) => number);
    expect(await numbers({})).toEqual([b.number, a.number, c.number]);
    expect(await numbers({ q: b.number })).toEqual([b.number]);
    expect(await numbers({ q: "OLA ben" })).toEqual([b.number]);
    expect(await numbers({ q: "%" })).toEqual([]);
    expect(await numbers({ payment: "PAID" })).toEqual([a.number]);
    expect(await numbers({ status: "PENDING_PAYMENT", sort: "oldest" })).toEqual([c.number, b.number]);
    expect(await numbers({ sort: "total" })).toHaveLength(3);
    // The whole of that day in Lagos, and not the next.
    expect(await numbers({ from: "2026-01-31", to: "2026-01-31" })).toEqual([c.number]);
    expect(await numbers({ from: "2026-02-01", to: "2026-02-01" })).toEqual([]);
    for (const query of [
      { status: "x" },
      { from: "2026-02-02", to: "2026-02-01" },
      { from: "soon" },
      { nope: "1" },
    ]) {
      expect((await send(boss, "GET", "admin/orders", { query })).status).toBe(422);
    }
  });
});

describe("inventory", () => {
  const itemOf = async (index = 0) =>
    (await db.inventoryItem.findUnique({ where: { variantId: product.variants[index].id } })).id;
  const change = async (kind, body, client = boss) =>
    send(client, "POST", `admin/inventory/[id]/${kind}`, { params: { id: await itemOf() }, body });

  it("writes down every change with who, why, before and after", async () => {
    expect((await change("receive", { quantity: 10, reason: "Supplier A" })).data).toMatchObject({
      onHand: 15,
      available: 15,
    });
    await change("adjust", { type: "STOCK_ADJUSTMENT_INCREASE", quantity: 1, reason: "Counted" });
    await change("adjust", { type: "STOCK_ADJUSTMENT_DECREASE", quantity: 2, reason: "Counted" });
    await change("adjust", { type: "DAMAGED_STOCK", quantity: 3, reason: "Bent" });
    await change("adjust", { type: "LOST_STOCK", quantity: 1, reason: "Missing" });
    const { data } = await send(boss, "GET", "admin/inventory/movements", {
      query: { item: await itemOf() },
    });
    expect(
      data.items.map(({ type, quantity, onHandBefore, onHandAfter }) => [
        type,
        quantity,
        onHandBefore,
        onHandAfter,
      ]),
    ).toEqual([
      ["LOST_STOCK", 1, 11, 10],
      ["DAMAGED_STOCK", 3, 14, 11],
      ["STOCK_ADJUSTMENT_DECREASE", 2, 16, 14],
      ["STOCK_ADJUSTMENT_INCREASE", 1, 15, 16],
      ["STOCK_RECEIVED", 10, 5, 15],
      ["INITIAL_STOCK", 5, 0, 5],
    ]);
    expect(data.items[0]).toMatchObject({ actorName: "Test Person", reason: "Missing" });
  });

  it("never goes below what is set aside for orders, even with many changes at once", async () => {
    await paidOrder(paystack, [[product, 3]]);
    const take = () => change("adjust", { type: "LOST_STOCK", quantity: 1, reason: "Count" });
    const answers = await Promise.all(Array.from({ length: 6 }, take));
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 200, 409, 409, 409, 409]);
    expect(await stockOf(product)).toEqual({ onHand: 3, reserved: 3 });
    for (const quantity of [0, -5, 1.5])
      expect((await change("receive", { quantity, reason: "x" })).status).toBe(422);
    expect((await change("receive", { quantity: 1 })).status).toBe(422);
  });

  it("agrees with its own history after a busy day", async () => {
    await delivered([[product, 2]]);
    const cancelled = await paidOrder(paystack, [[product, 1]]);
    await act(boss, cancelled, "cancel", { reason: "x" });
    await paidOrder(paystack, [[product, 1]]);
    await change("receive", { quantity: 4, reason: "x" });
    const wrong = await db.$queryRaw`
      SELECT i.sku FROM inventory_items i LEFT JOIN LATERAL (
        SELECT sum(m."onHandAfter" - m."onHandBefore") AS hand, sum(m."reservedAfter" - m."reservedBefore") AS held
        FROM inventory_movements m WHERE m."itemId" = i.id) h ON true
      WHERE i."onHand" <> coalesce(h.hand, 0) OR i.reserved <> coalesce(h.held, 0)`;
    expect(wrong).toEqual([]);
  });

  it("has a history nobody can rewrite, and figures the database protects", async () => {
    await expect(db.inventoryMovement.updateMany({ data: { quantity: 1 } })).rejects.toThrow();
    await expect(db.inventoryMovement.deleteMany()).rejects.toThrow();
    await expect(db.inventoryItem.updateMany({ data: { onHand: -1 } })).rejects.toThrow();
    await expect(db.inventoryItem.updateMany({ data: { reserved: 99 } })).rejects.toThrow();
    await expect(
      db.inventoryItem.create({ data: { variantId: product.variants[0].id, sku: "X" } }),
    ).rejects.toThrow();
  });

  it("finds what is low or out, by each item's own level", async () => {
    await send(boss, "PATCH", "admin/inventory/[id]", {
      params: { id: await itemOf() },
      body: { reorderThreshold: 5 },
    });
    const gone = await makeProduct({ stock: [0], costPrice: 100 });
    const list = async (query) =>
      (await send(boss, "GET", "admin/inventory", { query })).data.items.map(({ sku }) => sku);
    expect(await list({ level: "low" })).toEqual([product.variants[0].sku]);
    expect(await list({ level: "out" })).toEqual([gone.variants[0].sku]);
    expect(await list({ level: "restock" })).toEqual([gone.variants[0].sku, product.variants[0].sku]);
    expect(await list({ q: gone.name })).toEqual([gone.variants[0].sku]);
    const { inventorySummary } = await import("@/server/modules/inventory");
    const summary = await inventorySummary({ id: null, permissions: ["inventory.read"] });
    expect(summary).toEqual({ products: 2, skus: 3, onHand: 10, reserved: 0, available: 10, low: 1, out: 1 });
    expect(
      await inventorySummary({ id: null, permissions: ["inventory.read", "analytics.read"] }),
    ).toMatchObject({ value: 0, unitsWithoutCost: 10 });
  });

  it("keeps a variant that is set aside, and writes off one that is dropped", async () => {
    await paidOrder(paystack, [[product, 1]]);
    const { updateProduct } = await import("@/server/modules/catalogue");
    const actor = { id: null, permissions: ["products.update", "inventory.adjust"] };
    const keep = (index) => {
      const { id, sku, attributes, price, salePrice, active } = product.variants[index];
      return { variants: [{ id, sku, attributes, price, salePrice, active }] };
    };
    await expect(updateProduct(actor, product.id, keep(1))).rejects.toMatchObject({ status: 409 });
    await updateProduct(actor, product.id, keep(0));
    const orphan = await db.inventoryItem.findFirst({
      where: { variantId: null },
      include: { movements: true },
    });
    expect(orphan).toMatchObject({ onHand: 0, sku: product.variants[1].sku });
    expect(orphan.movements).toHaveLength(2);
  });
});

describe("permissions", () => {
  it("are checked for every step, and staff cannot be given the sensitive ones", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    const { id: itemId } = await db.inventoryItem.findFirst();
    const reader = await staff(
      ["orders.read", "inventory.read", "orders.cancel", "inventory.adjust"],
      "STAFF",
    );
    const tries = [
      () => move(order, "PROCESSING", {}, reader),
      () => act(reader, order, "cancel", { reason: "x" }), // Granted in the record, above the role's limit.
      () => act(reader, order, "notes", { body: "x" }),
      () => act(reader, order, "stock"),
      () =>
        send(reader, "POST", "admin/inventory/[id]/receive", {
          params: { id: itemId },
          body: { quantity: 1, reason: "x" },
        }),
      () =>
        send(reader, "POST", "admin/inventory/[id]/adjust", {
          params: { id: itemId },
          body: { type: "LOST_STOCK", quantity: 1, reason: "x" },
        }),
      () =>
        send(reader, "PATCH", "admin/inventory/[id]", {
          params: { id: itemId },
          body: { reorderThreshold: 1 },
        }),
      () => send(reader, "GET", "admin/inventory/movements"),
      () => send(reader, "GET", "admin/returns"),
    ];
    for (const attempt of tries) expect((await attempt()).status).toBe(403);
    expect((await read(order, reader)).status).toBe(200);
    expect((await read(order, visitor())).status).toBe(401);
    expect((await read(order, await staff([], "CUSTOMER", "c@example.com"))).status).toBe(403);
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 1 });
  });

  it("notes stay inside", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    expect((await act(boss, order, "notes", { body: "Fraud check\nsecond line" })).data.notes).toMatchObject([
      { body: "Fraud check\nsecond line", authorName: "Test Person" },
    ]);
    const seen = await send(order.client, "GET", "orders/[ref]", { params: { ref: order.key } });
    expect(seen.text).not.toMatch(/Fraud|Test Person|notes|exceptions|stockStatus|actorName/);
  });
});

it("a webhook for a cancelled order never brings it back", async () => {
  const order = await placedOrder([[product, 1]]);
  await startPayment(order);
  await act(boss, order, "cancel", { reason: "x" });
  paystack.pay(await lastReference(order));
  await webhook(charge(await lastReference(order)));
  expect((await read(order)).data).toMatchObject({ status: "CANCELLED", refundStatus: "REQUIRED" });
  expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 0 });
});
