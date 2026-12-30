import "server-only";
import { Prisma } from "@prisma/client";
import { bucketsOf, changeOf, grainFor, periodOf } from "@/lib/periods";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase } from "@/server/db/connection";
import { plain } from "@/server/db/plain";

/*
 * The store's figures, always counted from orders, never stored. docs/ANALYTICS.md says it in words.
 *
 *   A sale counts once, at the moment Paystack confirmed the payment (orders.paidAt). An order that
 *   was never paid, or a second payment for the same order, never counts.
 *   gross       what the pieces cost at their regular price
 *   discounts   gross minus what was charged for them
 *   delivery    what customers paid for delivery
 *   revenue     what customers paid: gross - discounts + delivery
 *   refunds     money that Paystack confirmed went back, on the day it did
 *   net         revenue - refunds
 *
 * All prices are the ones copied into the order. Today's catalogue is never used.
 */
const within = (column, { start, end }) =>
  Prisma.sql`${Prisma.raw(column)} >= ${start} AND ${Prisma.raw(column)} < ${end}`;

const query = async (sql) => plain(await getDatabase().$queryRaw(sql));
const one = async (sql) => (await query(sql))[0];

const paidIn = (period) =>
  one(Prisma.sql`
  SELECT count(*)::int AS orders,
    coalesce(sum(o.total), 0)::bigint AS revenue,
    coalesce(sum(o."shippingFee"), 0)::bigint AS delivery,
    coalesce(sum(i.gross), 0)::bigint AS gross,
    coalesce(sum(i.gross) - sum(o.subtotal), 0)::bigint AS discounts,
    coalesce(sum(i.units), 0)::int AS units
  FROM orders o
  JOIN LATERAL (
    SELECT sum("listPrice" * quantity) AS gross, sum(quantity) AS units FROM order_items WHERE "orderId" = o.id
  ) i ON true
  WHERE ${within('o."paidAt"', period)}`);

const refundedIn = (period) =>
  one(Prisma.sql`
  SELECT count(*)::int AS "refundedOrders", coalesce(sum(total), 0)::bigint AS refunds
  FROM orders WHERE ${within('"refundedAt"', period)} AND "refundStatus" = 'REFUNDED'`);

/** Orders by the day they were placed, and where they are today. */
const placedIn = (period) =>
  one(Prisma.sql`
  SELECT count(*)::int AS placed,
    count(*) FILTER (WHERE "paidAt" IS NOT NULL)::int AS paid,
    count(*) FILTER (WHERE status = 'PENDING_PAYMENT')::int AS "awaitingPayment",
    count(*) FILTER (WHERE status IN ('PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'READY_FOR_SHIPMENT'))::int AS pending,
    count(*) FILTER (WHERE status IN ('SHIPPED', 'DELIVERED'))::int AS fulfilled,
    count(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled
  FROM orders WHERE ${within('"createdAt"', period)}`);

const deliveredIn = (period) =>
  one(Prisma.sql`
  SELECT count(*)::int AS completed FROM orders WHERE ${within('"deliveredAt"', period)}`);

/** Accounts that existed when the period ended. */
const accountsAt = (moment) =>
  one(Prisma.sql`
  SELECT count(*)::int AS accounts FROM users WHERE role = 'CUSTOMER' AND "createdAt" < ${moment}`);

async function figuresFor(period) {
  const [paid, refunded, placed, delivered, accounts] = await Promise.all([
    paidIn(period),
    refundedIn(period),
    placedIn(period),
    deliveredIn(period),
    accountsAt(period.end),
  ]);
  const { orders: paidOrders, ...money } = paid;
  return {
    ...money,
    ...refunded,
    net: money.revenue - refunded.refunds,
    paidOrders,
    averageOrder: paidOrders === 0 ? 0 : Math.round(money.revenue / paidOrders),
    placed: placed.placed,
    placedAndPaid: placed.paid,
    awaitingPayment: placed.awaitingPayment,
    pending: placed.pending,
    fulfilled: placed.fulfilled,
    cancelled: placed.cancelled,
    ...delivered,
    ...accounts,
  };
}

const FORMAT = {
  hour: "YYYY-MM-DD HH24",
  day: "YYYY-MM-DD",
  week: "YYYY-MM-DD",
  month: "YYYY-MM-DD",
  year: "YYYY-MM-DD",
};
const bucket = (column, grain) =>
  Prisma.sql`to_char(date_trunc(${grain}, ${Prisma.raw(column)} AT TIME ZONE 'Africa/Lagos'), ${FORMAT[grain]})`;

async function seriesFor(period, grain) {
  const [paid, placed] = await Promise.all([
    query(Prisma.sql`
      SELECT ${bucket('"paidAt"', grain)} AS bucket, sum(total)::bigint AS revenue, count(*)::int AS orders
      FROM orders WHERE ${within('"paidAt"', period)} GROUP BY 1`),
    query(Prisma.sql`
      SELECT ${bucket('"createdAt"', grain)} AS bucket, count(*)::int AS placed
      FROM orders WHERE ${within('"createdAt"', period)} GROUP BY 1`),
  ]);
  const sales = new Map(paid.map((row) => [row.bucket, row]));
  const orders = new Map(placed.map((row) => [row.bucket, row.placed]));
  return bucketsOf(period, grain).map((at) => ({
    at,
    revenue: sales.get(at)?.revenue ?? 0,
    paidOrders: sales.get(at)?.orders ?? 0,
    placed: orders.get(at) ?? 0,
  }));
}

const describePeriod = ({ range, from, to, previous }) => ({
  range,
  from,
  to,
  previous: { from: previous.from, to: previous.to },
});

/** Every figure with its change, and revenue and orders over time beside the period before. */
export async function salesReport(actor, input = {}, now = new Date()) {
  requirePermission(actor, "analytics.read");
  const period = periodOf(input, now);
  const grain = grainFor(period, input.grain);
  const [current, before, series, previousSeries] = await Promise.all([
    figuresFor(period),
    figuresFor(period.previous),
    seriesFor(period, grain),
    seriesFor(period.previous, grain),
  ]);
  return {
    period: describePeriod(period),
    grain,
    figures: Object.fromEntries(
      Object.entries(current).map(([name, value]) => [name, changeOf(value, before[name])]),
    ),
    series,
    previousSeries,
  };
}

/* What was sold. */

const PAGE_SIZE = 20;
const GROUPS = {
  // A product that no longer exists is still told apart by the name it was sold under.
  product: {
    key: Prisma.sql`coalesce(i."productId"::text, i.name)`,
    label: Prisma.sql`i.name`,
    detail: Prisma.sql`i."categoryName"`,
  },
  variant: {
    key: Prisma.sql`coalesce(i."variantId"::text, i.sku)`,
    label: Prisma.sql`i.name`,
    detail: Prisma.sql`concat_ws(', ', nullif(i."variantName", ''), i.sku)`,
  },
  category: {
    key: Prisma.sql`i."categoryName"`,
    label: Prisma.sql`i."categoryName"`,
    detail: Prisma.sql`''::text`,
  },
};

/** The newest name is shown for something that was renamed; its sales stay one line. */
function soldQuery(by, period) {
  const { key, label, detail } = GROUPS[by];
  const latest = (value) => Prisma.sql`(array_agg(${value} ORDER BY o."paidAt" DESC))[1]`;
  return Prisma.sql`
    SELECT ${key} AS key, ${latest(label)} AS name, ${latest(detail)} AS detail,
      ${latest(Prisma.sql`i.image`)} AS image,
      sum(i.quantity)::int AS units, sum(i."lineTotal")::bigint AS revenue, count(DISTINCT o.id)::int AS orders
    FROM order_items i JOIN orders o ON o.id = i."orderId"
    WHERE ${within('o."paidAt"', period)}
    GROUP BY 1`;
}
/** For "sold the least": what is on sale now and was not bought at all belongs in that list. */
const UNSOLD = {
  product: Prisma.sql`
    UNION ALL SELECT p.id::text, p.name, c.name,
      (SELECT url FROM product_images m WHERE m."productId" = p.id ORDER BY m."isMain" DESC, m.position LIMIT 1),
      0, 0, 0
    FROM products p JOIN categories c ON c.id = p."categoryId"
    WHERE p.status = 'published' AND NOT EXISTS (SELECT 1 FROM sold WHERE sold.key = p.id::text)`,
  variant: Prisma.sql`
    UNION ALL SELECT v.id::text, p.name, v.sku,
      (SELECT url FROM product_images m WHERE m."productId" = p.id ORDER BY m."isMain" DESC, m.position LIMIT 1),
      0, 0, 0
    FROM product_variants v JOIN products p ON p.id = v."productId"
    WHERE p.status = 'published' AND v.active AND NOT EXISTS (SELECT 1 FROM sold WHERE sold.key = v.id::text)`,
  category: Prisma.empty,
};
const ORDER = {
  revenue: Prisma.sql`listed.revenue DESC, listed.units DESC, listed.name, listed.key`,
  units: Prisma.sql`listed.units DESC, listed.revenue DESC, listed.name, listed.key`,
  least: Prisma.sql`listed.units, listed.revenue, listed.name, listed.key`,
};

export async function productSales(actor, input = {}, now = new Date()) {
  requirePermission(actor, "analytics.read");
  const { by = "product", sort = "revenue", page = 1, pageSize = PAGE_SIZE } = input;
  const period = periodOf(input, now);
  const rows = await query(Prisma.sql`
    WITH sold AS (${soldQuery(by, period)}),
      before AS (${soldQuery(by, period.previous)}),
      listed AS (SELECT * FROM sold ${sort === "least" ? UNSOLD[by] : Prisma.empty})
    SELECT listed.*, coalesce(before.units, 0)::int AS "unitsBefore", (count(*) OVER ())::int AS total
    FROM listed LEFT JOIN before USING (key)
    ORDER BY ${ORDER[sort]}
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`);
  const total = rows[0]?.total ?? 0;
  return {
    period: describePeriod(period),
    items: rows.map(({ total: _total, unitsBefore, units, ...row }) => ({
      ...row,
      units,
      change: changeOf(units, unitsBefore),
    })),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

/* Who bought. A person is an email address, because most people buy without an account. */

export async function customerSales(actor, input = {}, now = new Date()) {
  requirePermission(actor, "analytics.read");
  const { page = 1, pageSize = PAGE_SIZE } = input;
  const period = periodOf(input, now);
  const [current, before, lifetime, newAccounts, newBefore, top] = await Promise.all([
    buyersIn(period),
    buyersIn(period.previous),
    one(Prisma.sql`
      SELECT count(DISTINCT email)::int AS buyers, count(*)::int AS orders,
        coalesce(sum(total) FILTER (WHERE "refundStatus" <> 'REFUNDED'), 0)::bigint AS spent
      FROM orders WHERE "paidAt" IS NOT NULL`),
    accountsIn(period),
    accountsIn(period.previous),
    // Names and addresses need their own permission. The figures above name nobody.
    actor.permissions.includes("customers.read") ? topCustomers(period, page, pageSize) : null,
  ]);
  const perBuyer = ({ orders, buyers }) => (buyers === 0 ? 0 : Math.round((orders / buyers) * 100) / 100);
  return {
    period: describePeriod(period),
    figures: {
      newAccounts: changeOf(newAccounts, newBefore),
      buyers: changeOf(current.buyers, before.buyers),
      firstTime: changeOf(current.firstTime, before.firstTime),
      returning: changeOf(current.buyers - current.firstTime, before.buyers - before.firstTime),
      ordersPerBuyer: changeOf(perBuyer(current), perBuyer(before)),
    },
    lifetime: {
      buyers: lifetime.buyers,
      ordersPerBuyer: perBuyer(lifetime),
      spentPerBuyer: lifetime.buyers === 0 ? 0 : Math.round(lifetime.spent / lifetime.buyers),
    },
    top,
  };
}

/** First-time: their first paid order ever is in the period. The others are returning. */
const buyersIn = (period) =>
  one(Prisma.sql`
  SELECT count(*)::int AS buyers, coalesce(sum(orders), 0)::int AS orders,
    count(*) FILTER (WHERE NOT EXISTS (
      SELECT 1 FROM orders e WHERE e.email = b.email AND e."paidAt" < ${period.start}))::int AS "firstTime"
  FROM (SELECT email, count(*) AS orders FROM orders WHERE ${within('"paidAt"', period)} GROUP BY email) b`);

const accountsIn = async (period) =>
  (
    await one(Prisma.sql`
    SELECT count(*)::int AS n FROM users WHERE role = 'CUSTOMER' AND ${within('"createdAt"', period)}`)
  ).n;

/** By what they spent in the period and got no refund for. */
async function topCustomers(period, page, pageSize) {
  const rows = await query(Prisma.sql`
    SELECT email, (array_agg("firstName" || ' ' || "lastName" ORDER BY "paidAt" DESC))[1] AS name,
      count(*)::int AS orders,
      coalesce(sum(total) FILTER (WHERE "refundStatus" <> 'REFUNDED'), 0)::bigint AS spent,
      max("paidAt") AS "lastOrderAt", (count(*) OVER ())::int AS total
    FROM orders WHERE ${within('"paidAt"', period)}
    GROUP BY email ORDER BY spent DESC, orders DESC, email
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`);
  const total = rows[0]?.total ?? 0;
  return {
    items: rows.map(({ total: _total, lastOrderAt, ...row }) => ({
      ...row,
      lastOrderAt: lastOrderAt.toISOString(),
    })),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}
