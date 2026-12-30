import "server-only";
import { Prisma } from "@prisma/client";
import { getDatabase } from "@/server/db/connection";
import { uniqueViolation } from "@/server/db/errors";
import { plain } from "@/server/db/plain";
import { conflict } from "@/server/errors/app-error";
import { openItem, retireItem } from "@/server/modules/inventory";
import { skusOf } from "./product.rules";

/** Images and variants in display order. */
const PARTS = {
  images: { orderBy: { position: "asc" } },
  variants: {
    orderBy: { position: "asc" },
    include: { inventory: { select: { onHand: true, reserved: true } } },
  },
};

/** A product as the rest of the module sees it: plain numbers, and stock beside each variant. */
function load(record) {
  if (!record) return record;
  const product = plain(record);
  const variants = product.variants.map(({ inventory, ...variant }) => ({
    ...variant,
    stockQuantity: inventory?.onHand ?? 0,
    reserved: inventory?.reserved ?? 0,
  }));
  return { ...product, variants };
}

/** Asked of the inventory each time, so there is no second figure that could be wrong. */
export function stockFilter(inStock) {
  const { reserved } = getDatabase().inventoryItem.fields;
  const some = { some: { active: true, inventory: { is: { onHand: { gt: reserved } } } } };
  return inStock ? { variants: some } : { NOT: { variants: some } };
}

const orders = {
  featured: [{ featured: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  "price-asc": [{ lowestPrice: "asc" }, { id: "asc" }],
  "price-desc": [{ lowestPrice: "desc" }, { id: "desc" }],
  name: [{ nameKey: "asc" }, { id: "asc" }],
};

export const findCategories = (database = getDatabase()) => loadCategories(database);

export async function countPublished(field) {
  const rows = await getDatabase().product.groupBy({
    by: field === "category" ? ["categoryId"] : [field, "categoryId"],
    where: { status: "published" },
    _count: true,
  });
  return rows.map((row) => ({ group: row[field] ?? null, category: row.categoryId, count: row._count }));
}

export async function findProducts(where, { sort = "featured", skip = 0, limit }, database = getDatabase()) {
  const products = await database.product.findMany({
    where,
    orderBy: orders[sort],
    skip,
    take: limit,
    include: PARTS,
  });
  return products.map(load);
}

export const countProducts = (where) => getDatabase().product.count({ where });

export async function findStones(where) {
  const rows = await getDatabase().product.groupBy({ by: ["stone"], where });
  return rows.map(({ stone }) => stone);
}

export const findProduct = async (where) =>
  load(await getDatabase().product.findFirst({ where, include: PARTS }));

export async function findPublishedSlugs() {
  const products = await getDatabase().product.findMany({
    where: { status: "published" },
    select: { slug: true },
    orderBy: orders.featured,
  });
  return products.map(({ slug }) => slug);
}

/* Inside a transaction. */

export const loadCategories = (tx) =>
  tx.category.findMany({ orderBy: [{ displayOrder: "asc" }, { name: "asc" }] });

/**
 * Confirms a category exists and holds it until the transaction ends, so that nothing can be added
 * to a category while it is being deleted. False when there is none.
 */
export async function lockCategory(tx, id, strength = "FOR SHARE") {
  const rows = await tx.$queryRaw`SELECT id FROM categories WHERE id = ${id}::uuid ${Prisma.raw(strength)}`;
  return rows.length > 0;
}

/** Any fixed number works; no other lock may use the same one. */
export const lockCategoryTree = (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(710001)`;

export async function countDependents(tx, id) {
  const products = await tx.product.count({ where: { categoryId: id } });
  const children = await tx.category.count({ where: { parentId: id } });
  return { products, children };
}

const image = (value) => (value === null ? Prisma.DbNull : value);
const categoryData = (input) => ({ ...input, image: image(input.image) });

export const insertCategory = (tx, input) => guard(tx.category.create({ data: categoryData(input) }));
export const updateCategory = (tx, id, input) =>
  guard(tx.category.update({ where: { id }, data: categoryData(input) }));
export const removeCategory = (tx, id) => tx.category.delete({ where: { id } });

/** Loads a product and holds it, so two changes to it happen one after the other. */
export async function lockProduct(tx, id) {
  await tx.$queryRaw`SELECT id FROM products WHERE id = ${id}::uuid FOR UPDATE`;
  return load(await tx.product.findUnique({ where: { id }, include: PARTS }));
}

const productData = ({ images: _images, variants: _variants, dimensionsMm, ...fields }) => ({
  ...fields,
  dimensionsMm: dimensionsMm === null ? Prisma.DbNull : dimensionsMm,
});
const inOrder = (items) => items.map((item, position) => ({ ...item, position }));
const variantData = ({
  id: _id,
  productId: _productId,
  stockQuantity: _stock,
  reserved: _reserved,
  ...data
}) => data;
const withoutProduct = ({ productId: _productId, ...image }) => image;

export async function insertProduct(tx, product, actor) {
  const data = {
    ...productData(product),
    images: { create: inOrder(product.images) },
    variants: { create: inOrder(product.variants).map(variantData) },
    skus: { create: skusOf(product).map((sku) => ({ sku })) },
  };
  const { id, variants } = await guard(tx.product.create({ data, include: { variants: true } }));
  const opening = new Map(product.variants.map(({ sku, stockQuantity = 0 }) => [sku, stockQuantity]));
  for (const variant of variants) await openItem(tx, variant, opening.get(variant.sku), actor);
  return load(await tx.product.findUnique({ where: { id }, include: PARTS }));
}

/** `before` is the locked record; `after` is the whole product as it should become. */
export async function updateProduct(tx, before, after, actor) {
  const { id } = before;
  const keep = after.variants.flatMap((variant) => variant.id ?? []);
  for (const variant of before.variants) {
    if (!keep.includes(variant.id)) await retireItem(tx, variant.id, actor);
  }
  await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keep } } });
  for (const variant of inOrder(after.variants)) {
    const data = variantData(variant);
    if (variant.id) {
      await tx.productVariant.update({ where: { id: variant.id, productId: id }, data });
      await guard(
        tx.inventoryItem.updateMany({
          where: { variantId: variant.id, sku: { not: variant.sku } },
          data: { sku: variant.sku },
        }),
      );
    } else {
      const created = await tx.productVariant.create({ data: { ...data, productId: id } });
      await guard(openItem(tx, created, variant.stockQuantity ?? 0, actor));
    }
  }
  const {
    id: _id,
    version: _version,
    createdAt: _created,
    updatedAt: _updated,
    ...fields
  } = productData(after);
  const data = {
    ...fields,
    version: { increment: 1 },
    images: { deleteMany: {}, create: inOrder(after.images.map(withoutProduct)) },
    skus: { deleteMany: {}, create: skusOf(after).map((sku) => ({ sku })) },
  };
  return load(await guard(tx.product.update({ where: { id }, data, include: PARTS })));
}

async function guard(work) {
  try {
    return await work;
  } catch (error) {
    const taken = uniqueViolation(error);
    if (!taken) throw error;
    const onSku = taken.includes("sku");
    throw conflict(onSku ? "Another product already uses this SKU." : "This web address is already in use.", {
      details: [{ field: onSku ? "sku" : "slug", message: "Already in use." }],
      cause: error,
    });
  }
}
