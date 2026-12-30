import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emptyDatabase, signInAs } from "./support";
import {
  attemptsOf,
  charge,
  checkPayment,
  fakePaystack,
  lastReference,
  makeProduct,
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

let paystack;
let product;
beforeEach(async () => {
  await emptyDatabase();
  paystack = fakePaystack();
  product = await makeProduct({ stock: [5] });
});
afterEach(() => vi.unstubAllGlobals());

const orderRow = ({ id }) =>
  db.order.findUnique({ where: { id }, include: { exceptions: true, events: true, reservations: true } });
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000);

describe("starting a payment", () => {
  it("sends the order's own amount in kobo, and gives the browser only an address", async () => {
    const order = await placedOrder([[product, 2]]);
    const { status, data, setCookies } = await startPayment(order);
    expect(status).toBe(200);
    expect(Object.keys(data)).toEqual(["url"]);
    expect(data.url).toMatch(/^https:\/\/checkout\.paystack\.com\//);
    expect(setCookies[0]).toMatch(/^store\.paying=.+; Path=\/payment; HttpOnly/);
    const [attempt] = await attemptsOf(order);
    expect(attempt).toMatchObject({
      status: "PENDING",
      amount: 2_350_000n,
      currency: "NGN",
      provider: "paystack",
    });
    expect(paystack.transactions.get(attempt.reference)).toMatchObject({
      amount: 2_350_000,
      currency: "NGN",
    });
    expect(attempt.reference).toMatch(/^[\w.=-]+$/);
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 2 });
    expect(await orderRow(order)).toMatchObject({
      status: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      stockStatus: "HELD",
      paidAt: null,
    });
  });

  it("works for an account, and for nobody else", async () => {
    const ada = await signInAs({ email: "ada@example.com", ip: "192.0.2.50" });
    const ben = await signInAs({ email: "ben@example.com", ip: "192.0.2.51" });
    const order = await placedOrder([[product, 1]], ada);
    const other = await placedOrder([[product, 1]]);
    expect((await startPayment({ client: ben, key: order.number })).status).toBe(404);
    expect((await startPayment({ client: visitor(), key: order.number })).status).toBe(404);
    expect((await startPayment({ client: visitor(), key: "A".repeat(43) })).status).toBe(404);
    expect((await startPayment({ client: other.client, key: order.number })).status).toBe(404);
    expect((await startPayment({ client: ada, key: order.number })).status).toBe(200);
  });

  it("continues the open payment instead of making another", async () => {
    const order = await placedOrder([[product, 1]]);
    const first = await startPayment(order);
    expect((await startPayment(order)).data).toEqual(first.data);
    expect(await attemptsOf(order)).toHaveLength(1);
    expect(await stockOf(product)).toMatchObject({ reserved: 1 });
  });

  it("opens one payment from many clicks at once", async () => {
    const order = await placedOrder([[product, 1]]);
    const answers = await Promise.all(Array.from({ length: 6 }, () => startPayment(order)));
    expect(answers.filter(({ status }) => status === 200).length).toBeGreaterThan(0);
    expect(new Set(answers.map(({ status }) => status)).size).toBeLessThanOrEqual(2);
    expect(await attemptsOf(order)).toHaveLength(1);
    expect(await stockOf(product)).toMatchObject({ reserved: 1 });
  });

  it("refuses paid, cancelled, late, foreign-currency and free orders", async () => {
    const paid = await paidOrder(paystack, [[product, 1]]);
    expect((await startPayment(paid)).status).toBe(409);
    for (const data of [
      { status: "CANCELLED" },
      { payBefore: new Date(0) },
      { currency: "USD" },
      { subtotal: 0, shippingFee: 0, total: 0 },
    ]) {
      const order = await placedOrder([[product, 1]]);
      await db.order.update({ where: { id: order.id }, data });
      expect((await startPayment(order)).status, JSON.stringify(data, String)).toBe(409);
      expect(await attemptsOf(order)).toHaveLength(0);
    }
  });

  it("refuses before any money moves when the stock is gone", async () => {
    const [first, second] = [await placedOrder([[product, 4]]), await placedOrder([[product, 2]])];
    await startPayment(first);
    const answer = await startPayment(second);
    expect(answer).toMatchObject({ status: 409 });
    expect(answer.error.message).toMatch(/sold out.*Nothing was charged/);
    expect(await attemptsOf(second)).toHaveLength(0);
  });

  it("lets a refused payment be tried again", async () => {
    const order = await placedOrder([[product, 1]]);
    paystack.state.mode = "refuse";
    expect((await startPayment(order)).status).toBe(503);
    expect(await attemptsOf(order)).toMatchObject([{ status: "FAILED" }]);
    paystack.state.mode = null;
    expect((await startPayment(order)).status).toBe(200);
    expect(await stockOf(product)).toMatchObject({ reserved: 1 });
  });

  it("asks Paystack what happened after a timeout, before trying again", async () => {
    const order = await placedOrder([[product, 1]]);
    paystack.state.mode = "lost"; // It worked at Paystack, but the answer never came.
    expect((await startPayment(order)).status).toBe(503);
    expect(await attemptsOf(order)).toMatchObject([{ status: "ABANDONED", authorizationUrl: null }]);
    paystack.state.mode = "down";
    expect((await startPayment(order)).status).toBe(503);
    expect((await startPayment(order)).status).toBe(503); // Asks about the first one again, and opens no other.
    expect(await attemptsOf(order)).toHaveLength(2);
    paystack.state.mode = null;
    await db.payment.updateMany({ where: { status: "PENDING" }, data: { createdAt: minutesAgo(2) } });
    expect((await startPayment(order)).status).toBe(200);
    // Sorted: the line above moved one of them back in time.
    expect((await attemptsOf(order)).map(({ status }) => status).sort()).toEqual([
      "ABANDONED",
      "FAILED",
      "PENDING",
    ]);
  });
});

describe("checking a payment", () => {
  it("confirms the order, sets the stock aside and does it once", async () => {
    const order = await placedOrder([[product, 2]]);
    await startPayment(order);
    expect((await checkPayment(order)).data).toMatchObject({
      state: "unfinished",
      order: { paymentStatus: "PENDING" },
    });
    paystack.pay(await lastReference(order));
    const answers = await Promise.all(Array.from({ length: 5 }, () => checkPayment(order)));
    for (const { data } of answers) {
      expect(data).toMatchObject({ state: "paid", order: { status: "CONFIRMED", paymentStatus: "PAID" } });
    }
    const row = await orderRow(order);
    expect(row).toMatchObject({ stockStatus: "RESERVED", exceptions: [] });
    expect(row.events.filter(({ kind }) => kind === "PAYMENT")).toHaveLength(1);
    expect(row.reservations).toMatchObject([{ status: "CONFIRMED", expiresAt: null }]);
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 2 });
    expect(await db.inventoryMovement.count({ where: { orderId: order.id } })).toBe(1);
    const [attempt] = await attemptsOf(order);
    expect(attempt).toMatchObject({ status: "SUCCESS", channel: "card" });
    expect(attempt.providerId > 4_294_967_296n).toBe(true);
    expect(attempt.appliedAt).not.toBeNull();
  });

  it.each([
    ["amount", { amount: 100 }],
    ["amount", { amount: "2350000.0" }],
    ["currency", { currency: "USD" }],
    ["email", { customer: { email: "someone@example.com" } }],
    ["reference", { reference: "another" }],
    ["test or live mode", { domain: "live" }],
  ])("does not accept a payment with another %s", async (what, change) => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    paystack.pay(await lastReference(order), change);
    expect((await checkPayment(order)).data).toMatchObject({
      state: "failed",
      order: { status: "PENDING_PAYMENT" },
    });
    const row = await orderRow(order);
    expect(row).toMatchObject({ paidAt: null, paymentStatus: "UNPAID" });
    expect(row.exceptions).toMatchObject([
      { type: "PAYMENT_MISMATCH", detail: expect.stringContaining(what) },
    ]);
  });

  it("lets a customer try again after a declined card", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    paystack.set(await lastReference(order), { status: "failed", gateway_response: "Insufficient funds" });
    expect((await checkPayment(order)).data).toMatchObject({
      state: "failed",
      order: { paymentStatus: "UNPAID", canPay: true },
    });
    expect((await attemptsOf(order))[0].failureReason).toBe("Insufficient funds");
    await startPayment(order);
    paystack.pay(await lastReference(order));
    expect((await checkPayment(order)).data.order.paymentStatus).toBe("PAID");
    expect((await attemptsOf(order)).map(({ status }) => status)).toEqual(["FAILED", "SUCCESS"]);
  });

  it.each(["ongoing", "pending", "processing", "queued", "something-new"])(
    "keeps waiting, and opens nothing new, while Paystack says %s",
    async (status) => {
      const order = await placedOrder([[product, 1]]);
      await startPayment(order);
      paystack.set(await lastReference(order), { status });
      expect((await checkPayment(order)).data).toMatchObject({
        state: "progress",
        order: { paymentStatus: "PENDING" },
      });
      expect((await startPayment(order)).data).toEqual({ state: "progress" });
      expect(await attemptsOf(order)).toHaveLength(1);
    },
  );

  it("never undoes a payment because of late news", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    for (const status of ["failed", "abandoned", "pending"]) {
      paystack.set(await lastReference(order), { status });
      await webhook(charge(await lastReference(order), { status }));
    }
    expect(await orderRow(order)).toMatchObject({ paymentStatus: "PAID", status: "CONFIRMED" });
  });

  it("says so when Paystack cannot be reached, and claims nothing", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    paystack.pay(await lastReference(order));
    paystack.state.mode = "down";
    expect((await checkPayment(order)).data).toMatchObject({
      state: "unreachable",
      order: { paymentStatus: "PENDING" },
    });
  });

  it("records a second payment of one order for a refund, and applies only the first", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    const first = await lastReference(order);
    await db.payment.updateMany({ data: { createdAt: minutesAgo(20) } });
    await startPayment(order);
    const second = await lastReference(order);
    expect(second).not.toBe(first);
    paystack.pay(first);
    paystack.pay(second);
    await Promise.all([webhook(charge(first)), webhook(charge(second))]);
    const attempts = await attemptsOf(order);
    expect(attempts.map(({ status }) => status)).toEqual(["SUCCESS", "SUCCESS"]);
    expect(attempts.filter(({ appliedAt }) => appliedAt)).toHaveLength(1);
    expect((await orderRow(order)).exceptions).toMatchObject([{ type: "PAID_TWICE", resolvedAt: null }]);
    expect(await stockOf(product)).toMatchObject({ reserved: 1 });
    // Once Paystack confirms that refund, the problem closes and the order stays paid.
    const extra = attempts.find(({ appliedAt }) => !appliedAt).reference;
    paystack.set(extra, { status: "reversed" });
    await webhook({ event: "refund.processed", data: { transaction_reference: extra } });
    const row = await orderRow(order);
    expect(row.exceptions[0].resolvedAt).not.toBeNull();
    expect(row).toMatchObject({ paymentStatus: "PAID", refundStatus: "NONE" });
  });
});

describe("webhooks", () => {
  it("confirm an order when the customer never came back", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    const reference = await lastReference(order);
    paystack.pay(reference);
    expect(await webhook(charge(reference))).toEqual({ received: true });
    expect(await orderRow(order)).toMatchObject({ paymentStatus: "PAID", status: "CONFIRMED" });
  });

  it("are done once, however often and however close together they arrive", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    const reference = await lastReference(order);
    paystack.pay(reference);
    await Promise.all([...Array.from({ length: 5 }, () => webhook(charge(reference))), checkPayment(order)]);
    await webhook(charge(reference));
    expect(await db.paymentWebhook.findMany()).toMatchObject([{ status: "PROCESSED", deliveries: 6 }]);
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 1 });
    expect((await orderRow(order)).events.filter(({ to }) => to === "CONFIRMED")).toHaveLength(1);
  });

  it("are not believed: Paystack is asked", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    await webhook(charge(await lastReference(order), { status: "success", amount: 1 }));
    expect(await orderRow(order)).toMatchObject({ paidAt: null, status: "PENDING_PAYMENT" });
  });

  it("are refused without a genuine signature, and leave no trace", async () => {
    const body = charge("x");
    const now = Math.floor(Date.now() / 1000);
    const refused = [
      { secret: "whsec_wrong" },
      { time: now - 301 },
      { time: now + 330 }, // Not 301: on a busy machine a second passes before it is checked.
      { headers: {} },
      { headers: { "paystack-signature": "t=1" } },
      { headers: { "paystack-signature": `t=${now},v1=whk:${"0".repeat(128)}` } },
      // The older signature does not count once there is a webhook secret.
      { headers: { "x-paystack-signature": "0".repeat(128) } },
    ];
    for (const options of refused)
      await expect(webhook(body, options)).rejects.toMatchObject({ status: 401 });
    expect(await db.paymentWebhook.count()).toBe(0);
  });

  it("about unknown payments and other events are noted and ignored", async () => {
    await webhook(charge("PSQ-UNKNOWN"));
    await webhook({ event: "transfer.success", data: {} });
    await webhook("[]");
    expect((await db.paymentWebhook.findMany()).map(({ status }) => status)).toEqual([
      "IGNORED",
      "IGNORED",
      "IGNORED",
    ]);
    await expect(webhook("{")).rejects.toMatchObject({ status: 400 });
  });

  it("are tried again by the scheduled work when Paystack could not be asked", async () => {
    const { runDueWork } = await import("@/server/modules/payments");
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    const reference = await lastReference(order);
    paystack.pay(reference);
    paystack.state.mode = "down";
    await webhook(charge(reference));
    expect(await db.paymentWebhook.findFirst()).toMatchObject({ status: "FAILED" });
    paystack.state.mode = null;
    await db.paymentWebhook.updateMany({ data: { receivedAt: minutesAgo(5) } });
    expect(await runDueWork()).toMatchObject({ webhooks: 1 });
    expect(await orderRow(order)).toMatchObject({ paymentStatus: "PAID" });
  });
});

describe("when nobody pays", () => {
  const due = async () => (await import("@/server/modules/payments")).runDueWork();
  const expire = async (order) => {
    await db.payment.updateMany({
      where: { orderId: order.id },
      data: { createdAt: minutesAgo(40), lastCheckedAt: minutesAgo(30) },
    });
    await db.stockReservation.updateMany({
      where: { orderId: order.id },
      data: { expiresAt: minutesAgo(1) },
    });
  };

  it("the held stock goes back on sale once, and the ledger shows it", async () => {
    const order = await placedOrder([[product, 2]]);
    await startPayment(order);
    expect(await due()).toMatchObject({ holdsReleased: 0 });
    await expire(order);
    const runs = await Promise.all([due(), due()]);
    expect(runs[0].holdsReleased + runs[1].holdsReleased).toBe(1);
    expect(await due()).toMatchObject({ holdsReleased: 0 });
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 0 });
    const types = (
      await db.inventoryMovement.findMany({ where: { orderId: order.id }, orderBy: { createdAt: "asc" } })
    ).map(({ type }) => type);
    expect(types).toEqual(["ORDER_RESERVED", "ORDER_RESERVATION_RELEASED"]);
    expect(await orderRow(order)).toMatchObject({
      stockStatus: "RELEASED",
      paymentStatus: "UNPAID",
      status: "PENDING_PAYMENT",
    });
  });

  it("a hold is kept while money may be on its way, or while Paystack cannot be asked", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    await expire(order);
    paystack.state.mode = "down";
    expect(await due()).toMatchObject({ holdsReleased: 0 });
    paystack.state.mode = null;
    paystack.set(await lastReference(order), { status: "ongoing" });
    expect(await due()).toMatchObject({ holdsReleased: 0, holdsExtended: 1 });
    await expire(order);
    paystack.pay(await lastReference(order));
    await due();
    expect(await orderRow(order)).toMatchObject({ paymentStatus: "PAID", stockStatus: "RESERVED" });
    expect(await stockOf(product)).toMatchObject({ reserved: 1 });
  });

  it("a late payment gets its stock again if it is still there", async () => {
    const order = await placedOrder([[product, 2]]);
    await startPayment(order);
    await expire(order);
    await due();
    const reference = await lastReference(order);
    paystack.pay(reference);
    await webhook(charge(reference));
    expect(await orderRow(order)).toMatchObject({
      status: "CONFIRMED",
      stockStatus: "RESERVED",
      exceptions: [],
    });
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 2 });
  });

  it("a late payment for sold-out pieces is kept and handed to staff", async () => {
    const late = await placedOrder([[product, 4]]);
    await startPayment(late);
    await expire(late);
    await due();
    await paidOrder(paystack, [[product, 3]]);
    const reference = await lastReference(late);
    paystack.pay(reference);
    await webhook(charge(reference));
    await webhook(charge(reference, { again: true }));
    const row = await orderRow(late);
    expect(row).toMatchObject({ paymentStatus: "PAID", status: "CONFIRMED", stockStatus: "SHORT" });
    expect(row.exceptions).toMatchObject([{ type: "STOCK_SHORT", resolvedAt: null }]);
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 3 });
  });

  it("the order is cancelled after its time, and a payment after that needs a refund", async () => {
    const order = await placedOrder([[product, 1]]);
    await startPayment(order);
    await expire(order);
    await db.order.update({ where: { id: order.id }, data: { payBefore: minutesAgo(1) } });
    expect(await due()).toMatchObject({ ordersCancelled: 1 });
    expect(await due()).toMatchObject({ ordersCancelled: 0 });
    const reference = await lastReference(order);
    paystack.pay(reference);
    await webhook(charge(reference));
    const row = await orderRow(order);
    expect(row).toMatchObject({ status: "CANCELLED", paymentStatus: "PAID", refundStatus: "REQUIRED" });
    expect(row.exceptions).toMatchObject([{ type: "PAID_AFTER_CANCEL" }]);
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 0 });
  });
});

describe("the last piece", () => {
  it("is sold to one of many people who pay at the same moment", async () => {
    const last = await makeProduct({ stock: [1] });
    const orders = [];
    for (let n = 0; n < 8; n += 1) orders.push(await placedOrder([[last, 1]]));
    const answers = await Promise.all(orders.map(startPayment));
    expect(answers.map(({ status }) => status).sort()).toEqual([200, ...Array(7).fill(409)]);
    expect(await stockOf(last)).toEqual({ onHand: 1, reserved: 1 });
  });

  it("is given to one order when many late payments arrive together", async () => {
    const last = await makeProduct({ stock: [8] });
    const orders = [];
    for (let n = 0; n < 6; n += 1) {
      const order = await placedOrder([[last, 1]]);
      await startPayment(order);
      paystack.pay(await lastReference(order));
      orders.push(order);
    }
    await db.$executeRaw`UPDATE stock_reservations SET status = 'RELEASED', "expiresAt" = NULL`;
    await db.$executeRaw`UPDATE inventory_items SET reserved = 0, "onHand" = 1 WHERE "variantId" = ${last.variants[0].id}::uuid`;
    await Promise.all(orders.map(checkPayment));
    const rows = await db.order.findMany({ include: { exceptions: true } });
    expect(rows.map(({ stockStatus }) => stockStatus).sort()).toEqual([
      "RESERVED",
      ...Array(5).fill("SHORT"),
    ]);
    expect(rows.every(({ paymentStatus }) => paymentStatus === "PAID")).toBe(true);
    expect(rows.flatMap(({ exceptions }) => exceptions)).toHaveLength(5);
    expect(await stockOf(last)).toEqual({ onHand: 1, reserved: 1 });
  });

  it("never blocks two orders for the same pieces in a different order", async () => {
    const other = await makeProduct({ stock: [40] });
    const many = await makeProduct({ stock: [40] });
    const orders = [];
    for (let n = 0; n < 10; n += 1) {
      orders.push(
        await placedOrder(
          n % 2
            ? [
                [many, 1],
                [other, 1],
              ]
            : [
                [other, 1],
                [many, 1],
              ],
        ),
      );
    }
    const answers = await Promise.all(orders.map(startPayment));
    expect(answers.every(({ status }) => status === 200)).toBe(true);
    expect(await stockOf(other)).toMatchObject({ reserved: 10 });
  });
});

describe("staff", () => {
  it("can ask Paystack again, which also finds a refund", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    const check = (client) =>
      send(client, "POST", "admin/orders/[id]/payments/check", { params: { id: order.id } });
    const reader = await staff(["orders.read"], "STAFF");
    expect((await check(reader)).status).toBe(403);
    expect((await check(order.client)).status).toBe(401);
    const manager = await staff(["orders.read", "orders.update"]);
    paystack.set(await lastReference(order), { status: "reversed" });
    const { data } = await check(manager);
    expect(data).toMatchObject({ paymentStatus: "REVERSED", refundStatus: "REFUNDED" });
    expect(data.exceptions).toMatchObject([{ type: "PAYMENT_REVERSED" }]);
    expect(JSON.stringify(data)).not.toMatch(/checkout\.paystack|accessCode|authorizationUrl/);
  });
});
