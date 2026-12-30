import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, emptyDatabase, signInAs } from "./support";
import { ADDRESS, makeProduct, send, staff, visitor } from "./store";

vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

let ring;
let boss;
beforeEach(async () => {
  await emptyDatabase();
  ring = await makeProduct({ stock: [50, 50] });
  boss = await staff(["analytics.read", "customers.read"]);
});

let count = 0;
/** An order as it would be after everything that happened to it. Amounts are in kobo. */
async function order({
  placed = "2026-05-10",
  paid = placed,
  email = "ada@example.com",
  lines,
  fee = 500,
  ...rest
}) {
  count += 1;
  const items = (lines ?? [{}]).map((line, position) => {
    const {
      quantity = 1,
      listPrice = 1000,
      unitPrice = listPrice,
      product = ring,
      variant = 0,
      ...more
    } = line;
    return {
      position,
      productId: product.id,
      variantId: product.variants[variant].id,
      name: product.name,
      variantName: `Size ${variant}`,
      sku: product.variants[variant].sku,
      categoryName: "Rings",
      quantity,
      listPrice,
      unitPrice,
      lineTotal: unitPrice * quantity,
      ...more,
    };
  });
  const subtotal = items.reduce((sum, { lineTotal }) => sum + lineTotal, 0);
  const at = (day) => (day ? new Date(day.length > 10 ? day : `${day}T12:00:00+01:00`) : null);
  return db.order.create({
    data: {
      number: `T-${count}`,
      accessHash: randomUUID(),
      checkoutKey: randomUUID(),
      cartId: randomUUID(),
      firstName: "Ada",
      lastName: "Obi",
      email,
      phone: "1",
      address: ADDRESS,
      searchText: "",
      deliveryMethod: "lagos",
      deliveryName: "Lagos",
      currency: "NGN",
      subtotal,
      shippingFee: fee,
      total: subtotal + fee,
      payBefore: new Date(),
      createdAt: at(placed),
      paidAt: at(paid),
      status: paid ? "CONFIRMED" : "PENDING_PAYMENT",
      paymentStatus: paid ? "PAID" : "UNPAID",
      ...rest,
      items: { create: items },
    },
  });
}
const MAY = { range: "custom", from: "2026-05-01", to: "2026-05-31" };
const report = async (query = MAY) => (await send(boss, "GET", "admin/analytics/sales", { query })).data;
const figure = async (name, query) => (await report(query)).figures[name];
const sold = async (query = {}) =>
  (await send(boss, "GET", "admin/analytics/products", { query: { ...MAY, ...query } })).data;

describe("sales figures", () => {
  it("are zero, not broken, for a store without orders", async () => {
    const { figures, series } = await report();
    for (const { value, before, percent } of Object.values(figures))
      expect([value, before, percent]).toEqual([0, 0, 0]);
    expect(series).toHaveLength(31);
    expect((await sold()).items).toEqual([]);
    const customers = await send(boss, "GET", "admin/analytics/customers", { query: MAY });
    expect(customers.data).toMatchObject({ lifetime: { buyers: 0, spentPerBuyer: 0 }, top: { items: [] } });
  });

  it("follow the definitions: gross, discounts, delivery, revenue, refunds and net", async () => {
    await order({
      lines: [
        { listPrice: 1000, unitPrice: 800, quantity: 3 },
        { listPrice: 5000, variant: 1 },
      ],
    });
    await order({ lines: [{ listPrice: 2000 }], fee: 0 });
    const { figures } = await report();
    const values = Object.fromEntries(Object.entries(figures).map(([name, { value }]) => [name, value]));
    expect(values).toMatchObject({
      gross: 3000 + 5000 + 2000,
      discounts: 600,
      delivery: 500,
      revenue: 7400 + 500 + 2000,
      units: 5,
      paidOrders: 2,
      averageOrder: 4950,
      refunds: 0,
      net: 9900,
    });
    expect(values.gross - values.discounts + values.delivery).toBe(values.revenue);
  });

  it("count only confirmed payments, whatever else is there", async () => {
    await order({});
    await order({ paid: null });
    await order({ paid: null, paymentStatus: "PENDING" });
    await order({ paid: null, status: "CANCELLED" });
    // A second, unapplied payment is not a second sale.
    const paid = await db.order.findFirst({ where: { paidAt: { not: null } } });
    for (const appliedAt of [new Date(), null]) {
      await db.payment.create({
        data: {
          orderId: paid.id,
          provider: "paystack",
          reference: randomUUID(),
          amount: 1500,
          currency: "NGN",
          email: "a@b.co",
          status: "SUCCESS",
          appliedAt,
        },
      });
    }
    const { figures } = await report();
    expect(figures.revenue.value).toBe(1500);
    expect(figures).toMatchObject({
      paidOrders: { value: 1 },
      placed: { value: 4 },
      awaitingPayment: { value: 2 },
      cancelled: { value: 1 },
      averageOrder: { value: 1500 },
    });
  });

  it("take a refund off on the day it was confirmed, and only then", async () => {
    await order({ placed: "2026-04-20", status: "CANCELLED", refundStatus: "REQUIRED" });
    await order({
      placed: "2026-04-21",
      status: "CANCELLED",
      paymentStatus: "REVERSED",
      refundStatus: "REFUNDED",
      refundedAt: new Date("2026-05-02T09:00:00+01:00"),
    });
    await order({ placed: "2026-05-05" });
    const { figures } = await report();
    expect(figures).toMatchObject({
      revenue: { value: 1500, before: 3000 },
      refunds: { value: 1500, before: 0 },
      net: { value: 0, before: 3000, percent: -100, direction: "down" },
    });
  });

  it("belong to the day in Lagos on which they were paid", async () => {
    await order({ placed: "2026-04-30", paid: "2026-04-30T23:59:59+01:00" });
    await order({ placed: "2026-04-30", paid: "2026-05-01T00:00:00+01:00" });
    await order({ placed: "2026-05-31", paid: "2026-05-31T23:59:59+01:00" });
    await order({ placed: "2026-05-31", paid: "2026-06-01T00:00:00+01:00" });
    const { figures, series } = await report();
    expect(figures.paidOrders.value).toBe(2);
    expect(series[0]).toMatchObject({ at: "2026-05-01", paidOrders: 1 });
    expect(series.at(-1)).toMatchObject({ at: "2026-05-31", paidOrders: 1 });
  });

  it("add up to the same total at every step, beside the period before", async () => {
    await order({ placed: "2026-04-02" });
    await order({ placed: "2026-05-04" });
    await order({ placed: "2026-05-28", lines: [{ quantity: 4 }] });
    for (const grain of ["day", "week", "month", "year"]) {
      const { series, previousSeries, figures, grain: used } = await report({ ...MAY, grain });
      expect(used).toBe(grain);
      const sum = (points) => points.reduce((total, { revenue }) => total + revenue, 0);
      expect([sum(series), sum(previousSeries)]).toEqual([figures.revenue.value, figures.revenue.before]);
      expect([sum(series), sum(previousSeries)]).toEqual([6000, 1500]);
    }
    expect(await figure("revenue")).toMatchObject({ percent: 300, direction: "up" });
  });

  it("refuse filters that make no sense", async () => {
    for (const query of [
      { range: "ever" },
      { range: "custom" },
      { range: "custom", from: "2026-05-02", to: "2026-05-01" },
      { range: "custom", from: "2026-02-30", to: "2026-03-01" },
      { range: "custom", from: "1990-01-01", to: "2026-01-01" },
      { range: "7d", from: "2026-01-01" },
      { grain: "minute" },
      { grain: "day'; DROP TABLE orders; --" },
    ]) {
      expect((await send(boss, "GET", "admin/analytics/sales", { query })).status).toBe(422);
    }
  });
});

describe("what was sold", () => {
  it("is grouped by product, variant and category from the order itself", async () => {
    const other = await makeProduct({ stock: [5] });
    await order({ lines: [{ quantity: 2 }, { variant: 1, quantity: 1, listPrice: 9000 }] });
    await order({ lines: [{ product: other, quantity: 5, listPrice: 100, categoryName: "Old name" }] });
    await order({ paid: null, lines: [{ quantity: 40 }] });
    await db.product.update({ where: { id: ring.id }, data: { name: "Renamed", price: 1n } });

    expect((await sold()).items).toMatchObject([
      { name: ring.name, units: 3, revenue: 11_000, orders: 1 },
      { name: other.name, units: 5, revenue: 500 },
    ]);
    expect((await sold({ sort: "units" })).items.map(({ units }) => units)).toEqual([5, 3]);
    expect((await sold({ by: "variant" })).items.map(({ revenue }) => revenue)).toEqual([9000, 2000, 500]);
    expect((await sold({ by: "category" })).items).toMatchObject([{ name: "Rings" }, { name: "Old name" }]);
  });

  it("lists pieces that nobody bought among the least sold, and pages in the database", async () => {
    for (let index = 0; index < 22; index += 1) await makeProduct({ stock: [1] });
    await makeProduct({ stock: [1], status: "draft" });
    await order({});
    const first = await sold({ sort: "least" });
    expect(first.pagination).toMatchObject({ total: 23, totalPages: 2 });
    expect(first.items[0].units).toBe(0);
    const second = await sold({ sort: "least", page: "2" });
    expect(second.items).toHaveLength(3);
    expect(second.items.at(-1)).toMatchObject({ key: ring.id, units: 1, change: { percent: null } });
  });
});

describe("customers", () => {
  const people = async (client = boss, query = MAY) =>
    (await send(client, "GET", "admin/analytics/customers", { query })).data;

  it("are first-time or returning by their first paid order ever, with or without an account", async () => {
    await order({ placed: "2026-01-05", email: "old@example.com" });
    await order({ placed: "2026-01-05", paid: null, email: "never-paid@example.com" });
    await order({ email: "old@example.com" });
    await order({ email: "new@example.com" });
    await order({ email: "new@example.com", placed: "2026-05-20", lines: [{ quantity: 9 }] });
    await order({ email: "never-paid@example.com" });
    const { figures, lifetime, top } = await people();
    expect(figures).toMatchObject({
      buyers: { value: 3 },
      firstTime: { value: 2 },
      returning: { value: 1 },
      ordersPerBuyer: { value: 1.33 },
    });
    expect(lifetime).toMatchObject({ buyers: 3, ordersPerBuyer: 1.67 });
    expect(top.items[0]).toMatchObject({ email: "new@example.com", orders: 2, spent: 11_000 });
  });

  it("are listed with what they really spent", async () => {
    const ada = await signInAs({ email: "ada@example.com", ip: "192.0.2.77" });
    await order({ userId: ada.id });
    await order({ userId: ada.id, paid: null });
    await order({ userId: ada.id, refundStatus: "REFUNDED", refundedAt: new Date() });
    const list = async (client, query = {}) => (await send(client, "GET", "admin/customers", { query })).data;
    expect((await list(boss)).items).toMatchObject([{ email: "ada@example.com", orders: 2, spent: 1500 }]);
    expect((await list(boss, { q: "%" })).items).toEqual([]);
    const reader = await staff(["customers.read"], "STAFF");
    expect((await list(reader)).items[0]).not.toHaveProperty("spent");
    expect(JSON.stringify(await list(boss))).not.toMatch(/password|token/i);
  });
});

describe("access", () => {
  it("is closed to visitors, customers and staff without the permission", async () => {
    const customer = await signInAs({ email: "c@example.com", ip: "192.0.2.78" });
    const clerk = await staff(["orders.read", "customers.read"], "STAFF");
    // Stored on the account, but more than this role may ever have.
    const cheat = await staff(["analytics.read"], "STAFF", "cheat@example.com");
    for (const [client, status] of [
      [visitor(), 401],
      [customer, 403],
      [clerk, 403],
      [cheat, 403],
    ]) {
      for (const path of ["sales", "products", "customers"]) {
        expect((await send(client, "GET", `admin/analytics/${path}`)).status).toBe(status);
      }
    }
    expect((await send(customer, "GET", "admin/customers")).status).toBe(403);
  });

  it("keeps names from someone who may see figures but not customers", async () => {
    await order({ email: "secret@example.com" });
    const analyst = await staff(["analytics.read"], "ADMIN");
    const answer = await send(analyst, "GET", "admin/analytics/customers", { query: MAY });
    expect(answer.data.top).toBeNull();
    expect(answer.text).not.toContain("secret@example.com");
  });
});
