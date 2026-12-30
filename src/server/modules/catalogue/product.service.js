import "server-only";
import { siteConfig } from "@/config/site";
import { requirePermission } from "@/server/auth/permissions";
import { runInTransaction } from "@/server/db/connection";
import { conflict, notFoundError, validationError } from "@/server/errors/app-error";
import * as repository from "./catalogue.repository";
import { withDescendants } from "./category.tree";
import { loadTree } from "./category.service";
import { toAdminProduct, toPublicProduct, toPublicProductDetail } from "./catalogue.view";
import { deriveFields } from "./product.rules";
import { slugify, stem, toWords } from "./text";

const DEFAULT_PAGE_SIZE = 24;

const missing = () => notFoundError("There is no such product.");
const invalidCategory = (field) =>
  validationError(undefined, { details: [{ field, message: "There is no such category." }] });
const problem = (field, message) => validationError(undefined, { details: [{ field, message }] });

/** Published, and in a category that is visible itself. */
function publicOnly(tree) {
  const hidden = [...tree.values()].filter((node) => !node.visible).map((node) => node.id);
  return { status: "published", ...(hidden.length > 0 ? { categoryId: { notIn: hidden } } : {}) };
}

/** Each word must begin a word of the product, or of its category's name. */
function matchWords(q, tree) {
  const words = toWords(q);
  if (words.length === 0) return [{ id: { in: [] } }]; // Only symbols were typed: match nothing.
  return words.slice(0, 8).map((word) => {
    const start = stem(word);
    const categories = [...tree.values()]
      .filter((node) => toWords(node.category.name).some((name) => name.startsWith(start)))
      .flatMap(withDescendants)
      .map((node) => node.id);
    const inProduct = { searchText: { contains: ` ${start}` } };
    return categories.length > 0 ? { OR: [inProduct, { categoryId: { in: categories } }] } : inProduct;
  });
}

function buildFilter(query, tree, { base, visibleOnly }) {
  const and = [base];
  if (query.category) {
    const node = [...tree.values()].find(
      ({ category, visible }) => category.slug === query.category && (visible || !visibleOnly),
    );
    if (!node) throw invalidCategory("category");
    const branch = withDescendants(node).map(({ id }) => id);
    and.push({ categoryId: branch.length === 1 ? branch[0] : { in: branch } });
  }
  if (query.collection) and.push({ collectionSlug: query.collection });
  if (query.stone) and.push({ stone: query.stone });
  if (query.tag) and.push({ tags: { has: query.tag } });
  if (query.ids) and.push({ id: { in: query.ids } });
  if (query.featured !== undefined) and.push({ featured: query.featured });
  if (query.sale !== undefined) and.push({ onSale: query.sale });
  if (query.availability) and.push(repository.stockFilter(query.availability === "in-stock"));
  if (query.minPrice !== undefined) and.push({ lowestPrice: { gte: query.minPrice } });
  if (query.maxPrice !== undefined) and.push({ lowestPrice: { lte: query.maxPrice } });
  if (query.q) and.push(...matchWords(query.q, tree));
  return { AND: and };
}

async function paginate(filter, query) {
  const page = query.page ?? 1;
  const pageSize = query.ids?.length ?? query.pageSize ?? DEFAULT_PAGE_SIZE;
  const [products, total] = await Promise.all([
    repository.findProducts(filter, {
      sort: query.sort,
      skip: (page - 1) * pageSize,
      limit: pageSize,
    }),
    repository.countProducts(filter),
  ]);
  const totalPages = Math.ceil(total / pageSize);
  return {
    products,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

const categoryOf = (tree, product) => tree.get(product.categoryId)?.category;

export async function listProducts(query = {}) {
  const tree = await loadTree();
  const filter = buildFilter(query, tree, { base: publicOnly(tree), visibleOnly: true });
  const { products, pagination } = await paginate(filter, query);
  return {
    items: products.map((product) => toPublicProduct(product, categoryOf(tree, product))),
    pagination,
  };
}

/**
 * Everything the cart and an order need to know about variants, by variant ID, as it is this moment.
 * What a customer cannot buy (a draft, a hidden category, a switched-off variant) is not in it.
 * `available` is the true count: cut it to the cart limit before showing it.
 */
export async function findSellable(variantIds, database) {
  if (variantIds.length === 0) return new Map();
  const tree = await loadTree(database);
  const products = await repository.findProducts(
    { AND: [publicOnly(tree), { variants: { some: { id: { in: variantIds } } } }] },
    { limit: variantIds.length },
    database,
  );
  const wanted = new Set(variantIds);
  return new Map(
    products.flatMap((product) => {
      const shown = toPublicProduct(product, categoryOf(tree, product));
      const stored = new Map(product.variants.map((variant) => [variant.id, variant]));
      return shown.variants
        .filter(({ id }) => wanted.has(id))
        .map((variant) => [
          variant.id,
          {
            variantId: variant.id,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            variantLabel: shown.variantLabel,
            variantName: variant.name,
            sku: stored.get(variant.id).sku,
            categoryName: shown.category?.name ?? "",
            image: shown.images[0] ?? null,
            price: variant.price,
            compareAt: variant.compareAt,
            currency: product.currency,
            available: stored.get(variant.id).stockQuantity - stored.get(variant.id).reserved,
          },
        ]);
    }),
  );
}

/** The stones that exist within a category or collection, for the filter bar. */
export async function listStones({ category, collection } = {}) {
  const tree = await loadTree();
  return repository.findStones(
    buildFilter({ category, collection }, tree, { base: publicOnly(tree), visibleOnly: true }),
  );
}

async function findPublic(match) {
  const tree = await loadTree();
  const product = await repository.findProduct({ AND: [publicOnly(tree), match] });
  return product && toPublicProductDetail(product, categoryOf(tree, product));
}

export async function getProduct(id) {
  const product = await findPublic({ id });
  if (!product) throw missing();
  return product;
}

/** Null when there is none: pages turn that into a 404. */
export const findProductBySlug = (slug) => findPublic({ slug });

export const listProductSlugs = repository.findPublishedSlugs;

/** The same category first, then the same collection, then anything featured. */
export async function listRelated(product, limit = 3) {
  const tree = await loadTree();
  const found = [];
  const groups = [
    product.category && { category: product.category.slug },
    product.collection && { collection: product.collection },
    {},
  ];
  for (const group of groups) {
    if (!group || found.length >= limit) continue;
    const taken = [product.id, ...found.map(({ id }) => id)];
    const filter = buildFilter(group, tree, {
      base: { ...publicOnly(tree), id: { notIn: taken } },
      visibleOnly: true,
    });
    found.push(...(await repository.findProducts(filter, { limit: limit - found.length })));
  }
  return found.map((item) => toPublicProduct(item, categoryOf(tree, item)));
}

/** Published products per collection. */
export async function countByCollection() {
  const [tree, rows] = await Promise.all([loadTree(), repository.countPublished("collectionSlug")]);
  const totals = {};
  for (const { group, category, count } of rows) {
    if (tree.get(category)?.visible) totals[group] = (totals[group] ?? 0) + count;
  }
  return totals;
}

/* Staff only. */

export async function listAllProducts(actor, query = {}) {
  requirePermission(actor, "products.read");
  const tree = await loadTree();
  const base = query.status ? { status: query.status } : {};
  const filter = buildFilter(query, tree, { base, visibleOnly: false });
  const { products, pagination } = await paginate(filter, query);
  return { items: products.map(toAdminProduct), pagination };
}

export async function getAnyProduct(actor, id) {
  requirePermission(actor, "products.read");
  const product = await repository.findProduct({ id });
  if (!product) throw missing();
  return toAdminProduct(product);
}

const DEFAULTS = {
  sku: null,
  salePrice: null,
  stone: "none",
  tags: [],
  images: [],
  brand: siteConfig.name,
  currency: siteConfig.currency,
};

/** The product as it would become, in the shape of a database record. */
const withChanges = (product, { collection, ...input }) => ({
  ...product,
  ...input,
  ...(collection === undefined ? {} : { collectionSlug: collection }),
});

export async function createProduct(actor, input) {
  requirePermission(actor, "products.create");
  const slug = input.slug ?? slugify(input.name);
  if (!slug) throw problem("slug", "Add a web address.");
  if (input.variants.some(({ id }) => id)) throw problem("variants", "New variants cannot have an ID.");
  if (input.variants.some(({ stockQuantity }) => stockQuantity > 0)) {
    requirePermission(actor, "inventory.receive");
  }
  const product = withChanges(DEFAULTS, { ...input, slug });
  const record = { ...product, ...deriveFields(product) };
  return runInTransaction(async (tx) => {
    if (!(await repository.lockCategory(tx, input.categoryId))) throw invalidCategory("categoryId");
    return toAdminProduct(await repository.insertProduct(tx, record, actor));
  });
}

/** Archiving, and anything that adds or writes off stock, needs its own permission as well. */
export async function updateProduct(actor, id, input) {
  requirePermission(actor, "products.update");
  if (input.status === "archived") requirePermission(actor, "products.delete");
  return applyChanges(actor, id, input);
}

function checkStock(actor, product, variants = []) {
  const stock = new Map(product.variants.map((variant) => [variant.id, variant.stockQuantity]));
  variants.forEach(({ id, stockQuantity }, index) => {
    // A form can be minutes old, and orders change stock all the time: never write a count from it.
    if (id && stockQuantity !== undefined && stockQuantity !== stock.get(id)) {
      throw problem(`variants.${index}.stockQuantity`, "Change stock in the inventory, with a reason.");
    }
  });
  const kept = variants.flatMap(({ id }) => id ?? []);
  if (variants.some(({ id, stockQuantity }) => !id && stockQuantity > 0)) {
    requirePermission(actor, "inventory.receive");
  }
  // Dropping a variant writes off whatever was left of it.
  if (variants.length > 0 && [...stock].some(([id, quantity]) => quantity > 0 && !kept.includes(id))) {
    requirePermission(actor, "inventory.adjust");
  }
}

async function applyChanges(actor, id, { version, ...input }) {
  return runInTransaction(async (tx) => {
    const product = await repository.lockProduct(tx, id);
    if (!product) throw missing();
    if (version !== undefined && version !== product.version) throw conflict();
    if (input.categoryId && !(await repository.lockCategory(tx, input.categoryId))) {
      throw invalidCategory("categoryId");
    }
    const known = new Set(product.variants.map((variant) => variant.id));
    const sent = (input.variants ?? []).flatMap((variant) => variant.id ?? []);
    if (sent.some((variantId) => !known.has(variantId)) || new Set(sent).size !== sent.length) {
      throw problem("variants", "A variant ID does not belong to this product, or is repeated.");
    }
    checkStock(actor, product, input.variants);
    const changed = withChanges(product, input);
    return toAdminProduct(
      await repository.updateProduct(tx, product, { ...changed, ...deriveFields(changed) }, actor),
    );
  });
}

/** Deleting archives: past orders will point at the product. Its SKUs and web address stay reserved. */
export async function archiveProduct(actor, id) {
  requirePermission(actor, "products.delete");
  return applyChanges(actor, id, { status: "archived" });
}
