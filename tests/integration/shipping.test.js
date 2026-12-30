import { createHmac, timingSafeEqual } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emptyDatabase, signInAs } from "./support";
import {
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
  stockOf,
  visitor,
} from "./store";

vi.stubEnv("PAYSTACK_SECRET_KEY", SECRET);
vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

const mail = vi.hoisted(() => ({ sent: [], fail: false, ready: true }));
vi.mock("@/server/integrations/email/delivery", () => ({
  canSendEmail: () => mail.ready,
  deliver: async () => {},
  deliveryMode: () => "email",
  sendEmail: async (message) => {
    if (mail.fail) throw Object.assign(new Error("To: ada@example.com"), { code: "ECONNECTION" });
    mail.sent.push(message);
    return "email";
  },
}));

// A courier that exists only here. It shows that the contract is enough to connect a real one.
const courier = vi.hoisted(() => ({ updates: [], down: false, asked: 0 }));
vi.mock("@/server/integrations/shipping/providers", async () => {
  const { WebhookRefused } = await import("@/server/integrations/shipping/refused");
  const STATUS = {
    moving: "IN_TRANSIT",
    van: "OUT_FOR_DELIVERY",
    done: "DELIVERED",
    back: "RETURNED_TO_SENDER",
  };
  const read = ({ id, number, status, at }) => ({
    trackingNumber: number,
    eventKey: id,
    status: STATUS[status] ?? null,
    externalStatus: status,
    occurredAt: new Date(at),
  });
  return {
    providers: [
      { id: "manual", name: "Followed by staff", isReady: () => true },
      { id: "off", name: "Without credentials", isReady: () => false, readWebhook: () => [] },
      {
        id: "pretend",
        name: "Pretend Courier",
        isReady: () => true,
        async fetchUpdates() {
          courier.asked += 1;
          if (courier.down) throw new Error("timeout");
          return courier.updates.map(read);
        },
        readWebhook({ rawBody, headers }) {
          const right = createHmac("sha256", "courier-secret").update(rawBody).digest();
          const given = Buffer.from(headers.get("x-signature") ?? "", "hex");
          if (given.length !== right.length || !timingSafeEqual(given, right)) throw new WebhookRefused();
          return JSON.parse(rawBody).map(read);
        },
      },
    ],
  };
});

const ALL = ["orders.read", "orders.update", "orders.fulfil", "orders.cancel"];
let paystack;
let product;
let boss;
beforeEach(async () => {
  await emptyDatabase();
  Object.assign(mail, { sent: [], fail: false, ready: true });
  Object.assign(courier, { updates: [], down: false, asked: 0 });
  paystack = fakePaystack();
  product = await makeProduct({ stock: [5] });
  boss = await staff(ALL);
});
afterEach(() => vi.unstubAllGlobals());

const step = (order, to) =>
  send(boss, "POST", "admin/orders/[id]/move", { params: { id: order.id }, body: { to } });
const read = async (order) =>
  (await send(boss, "GET", "admin/orders/[id]", { params: { id: order.id } })).data;
async function packed() {
  const order = await paidOrder(paystack, [[product, 1]]);
  await step(order, "PROCESSING");
  await step(order, "READY_FOR_SHIPMENT");
  return order;
}
async function withParcel(details) {
  const order = await packed();
  const { data } = await makeParcel(boss, order, details);
  return { order, parcel: data.shipments[0].id };
}
const empty = async () => (await import("@/server/modules/notifications")).sendDueNotifications();
const kinds = async (order) =>
  (await db.notification.findMany({ where: { orderId: order.id }, orderBy: { createdAt: "asc" } })).map(
    ({ kind }) => kind,
  );
const historyOf = async (parcel) =>
  (await db.shipmentEvent.findMany({ where: { shipmentId: parcel }, orderBy: { id: "asc" } })).map(
    ({ from, to, applied }) => [from, to, applied],
  );

describe("a parcel", () => {
  it("keeps its own history, and takes the order along", async () => {
    const { order, parcel } = await withParcel({ trackingNumber: "T-1", cost: 250_000 });
    expect(await stockOf(product)).toEqual({ onHand: 5, reserved: 1 });
    await moveParcel(boss, parcel, "READY_FOR_PICKUP", "On the shelf");
    expect((await read(order)).status).toBe("READY_FOR_SHIPMENT");
    await moveParcel(boss, parcel, "PICKED_UP");
    expect(await stockOf(product)).toEqual({ onHand: 4, reserved: 0 });
    await moveParcel(boss, parcel, "IN_TRANSIT");
    await moveParcel(boss, parcel, "OUT_FOR_DELIVERY");
    const { data } = await moveParcel(boss, parcel, "DELIVERED");
    expect(data).toMatchObject({ status: "DELIVERED", paymentStatus: "PAID" });
    expect(data.shipments[0]).toMatchObject({ status: "DELIVERED", cost: 250_000, next: [] });
    expect(data.shipments[0].events.map(({ from, to }) => [from, to])).toEqual([
      [null, "PENDING"],
      ["PENDING", "READY_FOR_PICKUP"],
      ["READY_FOR_PICKUP", "PICKED_UP"],
      ["PICKED_UP", "IN_TRANSIT"],
      ["IN_TRANSIT", "OUT_FOR_DELIVERY"],
      ["OUT_FOR_DELIVERY", "DELIVERED"],
    ]);
    expect(data.shipments[0].events[1]).toMatchObject({
      source: "STAFF",
      actorName: "Test Person",
      note: "On the shelf",
    });
    for (const change of [
      db.$executeRaw`UPDATE shipment_events SET note = 'x'`,
      db.$executeRaw`DELETE FROM shipment_events`,
    ]) {
      await expect(change).rejects.toThrow();
    }
  });

  it("refuses steps that are not next, and a step pressed twice", async () => {
    const { parcel } = await withParcel();
    expect((await moveParcel(boss, parcel, "DELIVERED")).status).toBe(409);
    expect((await moveParcel(boss, parcel, "nowhere")).status).toBe(422);
    const twice = await Promise.all([1, 2].map(() => moveParcel(boss, parcel, "PICKED_UP")));
    expect(twice.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await moveParcel(boss, parcel, "PENDING")).status).toBe(409);
    expect((await moveParcel(boss, parcel, "CANCELLED")).status).toBe(409);
    expect(await historyOf(parcel)).toHaveLength(2);
  });

  it("never leaves for an order that is unpaid, not packed or refunded, and never pays one", async () => {
    const unpaid = await placedOrder([[product, 1]]);
    expect((await makeParcel(boss, unpaid)).status).toBe(409);
    expect((await read(unpaid)).paymentStatus).toBe("UNPAID");

    const order = await paidOrder(paystack, [[product, 1]]);
    await step(order, "PROCESSING");
    const made = await makeParcel(boss, order);
    expect(made.status).toBe(201); // Booking a courier while packing is fine.
    const parcel = made.data.shipments[0].id;
    expect((await moveParcel(boss, parcel, "PICKED_UP")).status).toBe(409);
    await step(order, "READY_FOR_SHIPMENT");
    paystack.set(await lastReference(order), { status: "reversed" });
    await send(boss, "POST", "admin/orders/[id]/payments/check", { params: { id: order.id } });
    expect((await moveParcel(boss, parcel, "PICKED_UP")).status).toBe(409);
    expect(await historyOf(parcel)).toHaveLength(1);
  });

  it("can fail, travel again, come back, and be followed by a second parcel", async () => {
    const { order, parcel } = await withParcel({ trackingNumber: "A" });
    await moveParcel(boss, parcel, "OUT_FOR_DELIVERY");
    const failed = await moveParcel(boss, parcel, "DELIVERY_FAILED", "Nobody home");
    expect(failed.data).toMatchObject({ status: "SHIPPED", exceptions: [{ type: "DELIVERY_FAILED" }] });
    const again = await moveParcel(boss, parcel, "OUT_FOR_DELIVERY");
    expect(again.data.exceptions[0].resolvedAt).not.toBeNull();
    expect((await makeParcel(boss, order)).status).toBe(409); // One is still travelling.
    await moveParcel(boss, parcel, "RETURNED_TO_SENDER");
    expect(
      (await send(boss, "GET", "admin/shipments", { query: { attention: "true" } })).data.items,
    ).toHaveLength(1);

    const second = await makeParcel(boss, order, { trackingNumber: "B" });
    expect(second.data.shipments).toHaveLength(2);
    const next = second.data.shipments.find(({ trackingNumber }) => trackingNumber === "B").id;
    await moveParcel(boss, next, "PICKED_UP");
    expect(await stockOf(product)).toEqual({ onHand: 4, reserved: 0 }); // Taken once, not twice.
    expect((await moveParcel(boss, next, "DELIVERED")).data.status).toBe("DELIVERED");
    const seen = await send(order.client, "GET", "orders/[ref]", { params: { ref: order.key } });
    expect(seen.data.parcels.map(({ status }) => status)).toEqual(["RETURNED_TO_SENDER", "DELIVERED"]);
    expect(seen.text).not.toContain("Nobody home");
  });

  it("stays in the store when the order is cancelled", async () => {
    const { order, parcel } = await withParcel();
    await send(boss, "POST", "admin/orders/[id]/cancel", { params: { id: order.id }, body: { reason: "x" } });
    expect((await read(order)).shipments[0].status).toBe("CANCELLED");
    expect((await moveParcel(boss, parcel, "PICKED_UP")).status).toBe(409);
  });

  it("needs a carrier, a safe link and a number that no other parcel of that carrier has", async () => {
    const { parcel } = await withParcel({ trackingNumber: "SAME" });
    const other = await packed();
    for (const body of [
      { carrier: "" },
      { trackingUrl: "http://courier.example" },
      { trackingUrl: "javascript:alert(1)" },
      { cost: 1.5 },
      { cost: -1 },
      { provider: "off" },
      { provider: "nobody" },
      { status: "DELIVERED" },
    ]) {
      expect((await makeParcel(boss, other, body)).status).toBe(422);
    }
    expect((await makeParcel(boss, other, { trackingNumber: "SAME" })).status).toBe(409);
    expect((await makeParcel(boss, other, { trackingNumber: "SAME", carrier: "Another" })).status).toBe(201);
    const put = (body) =>
      send(boss, "PUT", "admin/shipments/[id]", {
        params: { id: parcel },
        body: { carrier: "New", ...body },
      });
    expect((await put({ estimatedDelivery: "2027-01-09" })).data.shipments[0]).toMatchObject({
      carrier: "New",
      trackingNumber: "",
      estimatedDelivery: "2027-01-09",
    });
  });
});

describe("who may do what", () => {
  it("refuses everyone without the permission, and strangers", async () => {
    const { order, parcel } = await withParcel();
    const reader = await staff(["orders.read"], "STAFF");
    const customer = await signInAs({ email: "c@example.com", ip: "192.0.2.9" });
    for (const [client, status] of [
      [visitor(), 401],
      [customer, 403],
      [reader, 403],
    ]) {
      expect((await makeParcel(client, order)).status).toBe(status);
      expect((await moveParcel(client, parcel, "PICKED_UP")).status).toBe(status);
      const put = { params: { id: parcel }, body: { carrier: "x" } };
      expect((await send(client, "PUT", "admin/shipments/[id]", put)).status).toBe(status);
      const { id } = await db.notification.findFirst();
      expect((await send(client, "POST", "admin/notifications/[id]/retry", { params: { id } })).status).toBe(
        status,
      );
    }
    expect((await send(customer, "GET", "admin/shipments")).status).toBe(403);
    expect((await send(customer, "GET", "admin/notifications")).status).toBe(403);
    expect((await send(reader, "GET", "admin/shipments")).status).toBe(200);
  });

  it("lets a customer follow only their own parcel, and hides details behind a link", async () => {
    const { order, parcel } = await withParcel({ trackingNumber: "T-9" });
    await moveParcel(boss, parcel, "PICKED_UP");
    const get = (client, ref) => send(client, "GET", "orders/[ref]", { params: { ref } });
    const byLink = await get(visitor(), order.key);
    expect(byLink.data.parcels).toMatchObject([
      { trackingNumber: "T-9", history: [{ status: "PICKED_UP" }] },
    ]);
    for (const secret of ["1 Marina Road", "ada@example.com", "+2348012345678"]) {
      expect(byLink.text).not.toContain(secret);
    }
    expect((await get(visitor(), order.number)).status).toBe(404);
    expect((await get(visitor(), "a".repeat(43))).status).toBe(404);
    const owner = await signInAs({ email: "owner@example.com", ip: "192.0.2.10" });
    const other = await signInAs({ email: "other@example.com", ip: "192.0.2.11" });
    await db.order.update({ where: { id: order.id }, data: { userId: owner.id } });
    expect((await get(other, order.number)).status).toBe(404);
    expect((await get(owner, order.number)).text).toContain("1 Marina Road");
  });

  it("finds parcels by order or tracking number, and shows late ones", async () => {
    const { order, parcel } = await withParcel({ trackingNumber: "ABC_1", estimatedDelivery: "2020-01-01" });
    await moveParcel(boss, parcel, "PICKED_UP");
    const list = async (query) => (await send(boss, "GET", "admin/shipments", { query })).data.items;
    expect(await list({ q: "abc_1" })).toMatchObject([{ late: true, order: { number: order.number } }]);
    expect(await list({ q: order.number })).toHaveLength(1);
    expect(await list({ q: "ABCx1" })).toHaveLength(0);
    expect(await list({ status: "PICKED_UP" })).toHaveLength(1);
    expect(await list({ status: "DELIVERED" })).toHaveLength(0);
    expect(await list({ attention: "true" })).toHaveLength(1);
  });
});

describe("news from a courier", () => {
  const details = { provider: "pretend", trackingNumber: "P-1" };
  const at = (minute) => new Date(Date.UTC(2027, 0, 1, 9, minute)).toISOString();
  function hook(body, { provider = "pretend", secret = "courier-secret" } = {}) {
    const text = JSON.stringify(body);
    const signature = createHmac("sha256", secret).update(text).digest("hex");
    return send(visitor(), "POST", "webhooks/shipping/[provider]", {
      params: { provider },
      body,
      headers: { "x-signature": signature },
    });
  }
  const news = (id, status, minute) => ({ id, number: "P-1", status, at: at(minute) });

  it("is believed only with the right signature, from a connected courier", async () => {
    const { parcel } = await withParcel(details);
    expect((await hook([news("1", "moving", 1)], { secret: "guess" })).status).toBe(401);
    for (const provider of ["manual", "off", "nobody"]) {
      expect((await hook([news("1", "moving", 1)], { provider })).status).toBe(404);
    }
    expect(await historyOf(parcel)).toHaveLength(1);
  });

  it("counts once, however often and at the same time it arrives", async () => {
    const { order, parcel } = await withParcel(details);
    const answers = await Promise.all(Array.from({ length: 5 }, () => hook([news("1", "van", 5)])));
    expect(answers.every(({ status }) => status === 200)).toBe(true);
    expect(await historyOf(parcel)).toEqual([
      [null, "PENDING", true],
      ["PENDING", "OUT_FOR_DELIVERY", true],
    ]);
    expect((await kinds(order)).filter((kind) => kind === "OUT_FOR_DELIVERY")).toHaveLength(1);
    // Other news with the same meaning is not a new event either.
    await hook([news("2", "van", 6)]);
    expect(await historyOf(parcel)).toHaveLength(2);
    expect((await read(order)).shipments[0].events[1]).toMatchObject({
      source: "PROVIDER",
      actorName: "Pretend Courier",
      externalStatus: "van",
    });
  });

  it("keeps late news without going back", async () => {
    const { order, parcel } = await withParcel(details);
    await hook([news("3", "done", 30)]);
    await hook([news("1", "moving", 10), news("2", "van", 20), news("9", "coffee", 25)]);
    expect((await read(order)).status).toBe("DELIVERED");
    expect(await historyOf(parcel)).toEqual([
      [null, "PENDING", true],
      ["PENDING", "DELIVERED", true],
      ["DELIVERED", "IN_TRANSIT", false],
      ["DELIVERED", "OUT_FOR_DELIVERY", false],
    ]);
    expect((await kinds(order)).filter((kind) => /DELIVER|SHIPPED/.test(kind))).toEqual(["DELIVERED"]);
    const seen = await send(order.client, "GET", "orders/[ref]", { params: { ref: order.key } });
    expect(seen.data.parcels[0].history).toHaveLength(1);
  });

  it("cannot send off an order that is not packed", async () => {
    const order = await paidOrder(paystack, [[product, 1]]);
    await step(order, "PROCESSING");
    const { data } = await makeParcel(boss, order, details);
    expect((await hook([news("1", "van", 1)])).status).toBe(200);
    expect((await read(order)).status).toBe("PROCESSING");
    expect((await historyOf(data.shipments[0].id)).at(-1)).toEqual(["PENDING", "OUT_FOR_DELIVERY", false]);
  });

  it("is fetched by the scheduled job, less often while the courier is down", async () => {
    const { syncShipments } = await import("@/server/modules/orders");
    const { order } = await withParcel(details);
    courier.down = true;
    await syncShipments();
    const waiting = await db.shipment.findFirst();
    expect(waiting).toMatchObject({ syncFailures: 1, status: "PENDING" });
    expect(waiting.nextSyncAt.getTime()).toBeGreaterThan(Date.now() + 25 * 60 * 1000);
    expect(await syncShipments()).toBe(0); // Not its turn yet.
    Object.assign(courier, { down: false, updates: [news("1", "moving", 1), news("2", "done", 2)] });
    await db.shipment.updateMany({ data: { nextSyncAt: new Date(0) } });
    await syncShipments();
    expect((await read(order)).status).toBe("DELIVERED");
    expect(await db.shipment.findFirst()).toMatchObject({ nextSyncAt: null });
  });
});

describe("messages to customers", () => {
  it("follow the order, one for each thing that happened", async () => {
    const { order, parcel } = await withParcel({
      trackingNumber: "T-1",
      trackingUrl: "https://courier.example/T-1",
    });
    await moveParcel(boss, parcel, "PICKED_UP");
    await moveParcel(boss, parcel, "OUT_FOR_DELIVERY");
    await moveParcel(boss, parcel, "DELIVERED");
    expect(await kinds(order)).toEqual([
      "ORDER_PLACED",
      "PAYMENT_CONFIRMED",
      "ORDER_PROCESSING",
      "ORDER_READY",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ]);
    expect(await empty()).toEqual({ sent: 7, failed: 0 });
    expect(await empty()).toEqual({ sent: 0, failed: 0 });
    const shipped = mail.sent.find(({ kind }) => kind === "order-shipped");
    expect(shipped).toMatchObject({ to: "ada@example.com" });
    for (const part of [
      order.number,
      "Ada",
      "Test courier",
      "T-1",
      "https://courier.example/T-1",
      `/order/${order.key}`,
    ]) {
      expect(shipped.text).toContain(part);
      expect(shipped.html).toContain(part);
    }
    for (const { text, html } of mail.sent) {
      expect(text + html).not.toMatch(/Marina Road|2348012345678|undefined|NaN|\[object/);
    }
  });

  it("tell about a tracking number only when it comes after the parcel left", async () => {
    const { order, parcel } = await withParcel();
    const put = (trackingNumber) =>
      send(boss, "PUT", "admin/shipments/[id]", {
        params: { id: parcel },
        body: { carrier: "Test courier", trackingNumber },
      });
    await put("EARLY");
    expect(await kinds(order)).not.toContain("TRACKING_ADDED");
    await moveParcel(boss, parcel, "PICKED_UP");
    await put("LATER");
    await put("LATER");
    expect((await kinds(order)).filter((kind) => kind === "TRACKING_ADDED")).toHaveLength(1);
  });

  it("cannot undo a payment or a parcel when they fail, and are tried again", async () => {
    mail.fail = true;
    const { order, parcel } = await withParcel();
    await empty();
    await moveParcel(boss, parcel, "PICKED_UP");
    expect(await read(order)).toMatchObject({ status: "SHIPPED", paymentStatus: "PAID" });
    const placed = () =>
      db.notification.findFirst({ where: { kind: "ORDER_PLACED" }, include: { tries: true } });
    expect(await placed()).toMatchObject({
      status: "WAITING",
      attempts: 1,
      tries: [{ ok: false, error: "ECONNECTION" }],
    });
    await empty();
    expect((await placed()).attempts).toBe(1); // Waits before trying again.
    for (let attempt = 2; attempt <= 6; attempt += 1) {
      await db.notification.updateMany({ data: { nextAttemptAt: new Date(0) } });
      await empty();
    }
    const failed = await placed();
    expect(failed).toMatchObject({ status: "FAILED", attempts: 6 });
    mail.fail = false;
    const retry = () => send(boss, "POST", "admin/notifications/[id]/retry", { params: { id: failed.id } });
    expect((await retry()).status).toBe(200);
    await empty();
    expect(await placed()).toMatchObject({ status: "SENT", sentBy: "email" });
    expect((await retry()).status).toBe(409); // Sent once is enough.
  });

  it("are sent once by several workers, and taken over from one that died", async () => {
    await placedOrder([[product, 1]]);
    await placedOrder([[product, 1]]);
    await Promise.all([empty(), empty(), empty(), empty()]);
    expect(mail.sent).toHaveLength(2);
    await db.notification.updateMany({
      data: { status: "SENDING", lockedUntil: new Date(Date.now() + 60_000) },
    });
    expect(await empty()).toEqual({ sent: 0, failed: 0 });
    await db.notification.updateMany({ data: { lockedUntil: new Date(0) } });
    expect(await empty()).toEqual({ sent: 2, failed: 0 });
    expect(new Set(mail.sent.map(({ messageId }) => messageId)).size).toBe(2);
  });

  it("wait while there is no mail server, and are not sent when they are old news", async () => {
    mail.ready = false;
    const order = await placedOrder([[product, 1]]);
    await empty();
    const message = () => db.notification.findFirst({ where: { orderId: order.id } });
    expect(await message()).toMatchObject({ status: "WAITING", attempts: 0 });
    mail.ready = true;
    await db.notification.updateMany({ data: { createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) } });
    await empty();
    expect(await message()).toMatchObject({ status: "EXPIRED" });
    expect(mail.sent).toEqual([]);
  });
});
