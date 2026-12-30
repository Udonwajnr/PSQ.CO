import "server-only";
import { Prisma } from "@prisma/client";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { plain } from "@/server/db/plain";
import { notFoundError } from "@/server/errors/app-error";
import { availableOf, lockItems, move } from "./ledger";

const PAGE_SIZE = 30;
const missing = () => notFoundError("There is no such stock item.");

/** The one definition of a stock level. `stockLevel` says the same to JavaScript. */
const LEVELS = {
  out: Prisma.sql`i."onHand" - i.reserved <= 0`,
  low: Prisma.sql`i."onHand" - i.reserved BETWEEN 1 AND i."reorderThreshold"`,
  "in-stock": Prisma.sql`i."onHand" - i.reserved > i."reorderThreshold"`,
  // Low or out: what to buy next.
  restock: Prisma.sql`i."onHand" - i.reserved <= i."reorderThreshold"`,
};
export const stockLevel = (item) =>
  availableOf(item) <= 0 ? "out" : availableOf(item) <= item.reorderThreshold ? "low" : "in-stock";

const FROM = Prisma.sql`
  FROM inventory_items i
  JOIN product_variants v ON v.id = i."variantId"
  JOIN products p ON p.id = v."productId"`;
/** What the store sells now. Archived products and switched-off variants never need restocking. */
const ON_SALE = Prisma.sql`p.status <> 'archived' AND v.active`;

const toView = (row) => ({
  id: row.id,
  sku: row.sku,
  productId: row.productId,
  name: row.name,
  slug: row.slug,
  variantName: (row.attributes ?? []).map(({ value }) => value).join(" / "),
  image: row.image ?? null,
  onHand: row.onHand,
  reserved: row.reserved,
  available: availableOf(row),
  reorderThreshold: row.reorderThreshold,
  level: stockLevel(row),
  updatedAt: row.updatedAt.toISOString(),
});

const COLUMNS = Prisma.sql`
  i.id, i.sku, i."onHand", i.reserved, i."reorderThreshold", i."updatedAt",
  p.id AS "productId", p.name, p.slug, v.attributes,
  (SELECT url FROM product_images m WHERE m."productId" = p.id
   ORDER BY m."isMain" DESC, m.position LIMIT 1) AS image`;

const likePattern = (text) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

export async function listInventory(actor, { q, level, page = 1, pageSize = PAGE_SIZE } = {}) {
  requirePermission(actor, "inventory.read");
  const where = Prisma.sql`WHERE ${ON_SALE}
    ${level ? Prisma.sql`AND ${LEVELS[level]}` : Prisma.empty}
    ${q ? Prisma.sql`AND (p.name ILIKE ${likePattern(q)} OR i.sku ILIKE ${likePattern(q)})` : Prisma.empty}`;
  const [rows, [{ total }]] = await Promise.all([
    getDatabase().$queryRaw`
      SELECT ${COLUMNS} ${FROM} ${where}
      ORDER BY ${level ? Prisma.sql`i."onHand" - i.reserved, ` : Prisma.empty} p."nameKey", p.id, v.position
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    getDatabase().$queryRaw`SELECT count(*)::int AS total ${FROM} ${where}`,
  ]);
  return {
    items: rows.map(toView),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getItem(actor, id) {
  requirePermission(actor, "inventory.read");
  const [row] = await getDatabase().$queryRaw`SELECT ${COLUMNS} ${FROM} WHERE i.id = ${id}::uuid`;
  if (!row) throw missing();
  return toView(row);
}

/** `value` counts only pieces whose cost price is known; `unitsWithoutCost` says how many are left out. */
export async function inventorySummary(actor) {
  requirePermission(actor, "inventory.read");
  const [row] = await getDatabase().$queryRaw`
    SELECT count(DISTINCT p.id)::int AS products,
      count(*)::int AS skus,
      coalesce(sum(i."onHand"), 0)::int AS "onHand",
      coalesce(sum(i.reserved), 0)::int AS reserved,
      count(*) FILTER (WHERE ${LEVELS.low})::int AS low,
      count(*) FILTER (WHERE ${LEVELS.out})::int AS out,
      coalesce(sum(i."onHand" * p."costPrice"), 0)::bigint AS value,
      coalesce(sum(i."onHand") FILTER (WHERE p."costPrice" IS NULL), 0)::int AS "unitsWithoutCost"
    ${FROM} WHERE ${ON_SALE}`;
  const { value, unitsWithoutCost, ...counts } = plain(row);
  return {
    ...counts,
    available: counts.onHand - counts.reserved,
    // What the store paid for its stock is not for everyone who counts it.
    ...(actor.permissions.includes("analytics.read") ? { value, unitsWithoutCost } : {}),
  };
}

/** The history: of one item, or of everything. The newest first. */
export async function listMovements(actor, { item, type, page = 1 } = {}) {
  requirePermission(actor, "inventory.history.read");
  const where = { ...(item ? { itemId: item } : {}), ...(type ? { type } : {}) };
  const [rows, total] = await Promise.all([
    getDatabase().inventoryMovement.findMany({
      where,
      include: {
        order: { select: { id: true, number: true } },
        item: { select: { sku: true, variant: { select: { product: { select: { name: true } } } } } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getDatabase().inventoryMovement.count({ where }),
  ]);
  return {
    items: rows.map(({ actorId: _actorId, item: { sku, variant }, createdAt, ...row }) => ({
      ...row,
      sku,
      name: variant?.product.name ?? null,
      createdAt: createdAt.toISOString(),
    })),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}

async function change(actor, id, type, { quantity, reason }) {
  await runInTransaction(async (tx) => {
    const [item] = await lockItems(tx, [id]);
    if (!item?.variantId) throw missing();
    await move(tx, item, type, quantity, { reason, actor });
  });
  return getItem({ ...actor, permissions: [...actor.permissions, "inventory.read"] }, id);
}

export async function receiveStock(actor, id, input) {
  requirePermission(actor, "inventory.receive");
  return change(actor, id, "STOCK_RECEIVED", input);
}

/** Corrections, damage and loss. Only managers and above can be given this permission. */
export async function adjustStock(actor, id, { type, ...input }) {
  requirePermission(actor, "inventory.adjust");
  return change(actor, id, type, input);
}

export async function changeThreshold(actor, id, { reorderThreshold }) {
  requirePermission(actor, "inventory.update");
  const { count } = await getDatabase().inventoryItem.updateMany({
    where: { id, variantId: { not: null } },
    data: { reorderThreshold },
  });
  if (count === 0) throw missing();
  return { id, reorderThreshold };
}
