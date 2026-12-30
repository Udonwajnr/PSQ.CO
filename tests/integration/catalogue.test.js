import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db, signInAs } from "./support";

// Next.js provides the cache at run time. The tests only check that a change asks for a refresh.
const revalidateTag = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidateTag, cacheTag: () => {}, cacheLife: () => {} }));

const catalogue = await import("@/server/modules/catalogue");
const routes = {
  "/api/products": await import("@/app/api/products/route"),
  "/api/products/:id": await import("@/app/api/products/[id]/route"),
  "/api/categories": await import("@/app/api/categories/route"),
  "/api/categories/:id": await import("@/app/api/categories/[id]/route"),
  "/api/admin/products": await import("@/app/api/admin/products/route"),
  "/api/admin/products/:id": await import("@/app/api/admin/products/[id]/route"),
  "/api/admin/categories": await import("@/app/api/admin/categories/route"),
};

let staffCookie;

/** Calls a Route Handler the way Next.js does. Staff requests carry a session cookie. */
async function call(method, path, { body, staff = false, cookie = staffCookie } = {}) {
  const url = new URL(path, "http://test");
  const [, base, id] = /^(\/api\/(?:admin\/)?\w+)(?:\/([^/]+))?$/.exec(url.pathname);
  const request = new Request(url, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(staff ? { cookie } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const handler = routes[id ? `${base}/:id` : base][method];
  const response = await handler(request, { params: Promise.resolve({ id }) });
  return { status: response.status, ...(await response.json()) };
}
const staff = (method, path, body) => call(method, path, { body, staff: true });
const names = ({ data }) => data.items.map(({ name }) => name);

let rings;
let count = 0;
const productInput = (rest = {}) => {
  count += 1;
  return {
    name: `Ring ${count}`,
    categoryId: rings,
    price: 100_000,
    status: "published",
    variants: [{ sku: `SKU-${count}`, attributes: [{ name: "Size", value: "52" }], stockQuantity: 3 }],
    ...rest,
  };
};
const createProduct = async (rest) => {
  const result = await staff("POST", "/api/products", productInput(rest));
  expect(result.error).toBeUndefined();
  return result.data;
};
const createCategory = async (body) => (await staff("POST", "/api/categories", body)).data;

beforeAll(async () => {
  const { cookies } = await signInAs({ email: "owner@example.com", role: "OWNER" });
  staffCookie = [...cookies].map((pair) => pair.join("=")).join("; ");
});
beforeEach(async () => {
  await db.product.deleteMany();
  await db.category.deleteMany();
  rings = (await createCategory({ name: "Rings" })).id;
  revalidateTag.mockClear();
});

describe("staff-only changes", () => {
  const ID = "01234567-89ab-7def-8123-456789abcdef";
  it.each([
    ["POST", "/api/products"],
    ["PATCH", `/api/products/${ID}`],
    ["DELETE", `/api/products/${ID}`],
    ["POST", "/api/categories"],
    ["PATCH", `/api/categories/${ID}`],
    ["DELETE", `/api/categories/${ID}`],
    ["GET", "/api/admin/products"],
    ["GET", `/api/admin/products/${ID}`],
    ["GET", "/api/admin/categories"],
  ])("%s %s refuses a missing or made-up session", async (method, path) => {
    const body = method === "POST" || method === "PATCH" ? { name: "x" } : undefined;
    expect((await call(method, path, { body })).status).toBe(401);
    expect(
      (await call(method, path, { body, staff: true, cookie: "store.session_token=wrong" })).error.code,
    ).toBe("UNAUTHENTICATED");
  });

  it("is refused by the services themselves, not only by the routes", async () => {
    await expect(catalogue.createProduct(null, productInput())).rejects.toMatchObject({ status: 401 });
    await expect(catalogue.archiveProduct({ permissions: [] }, ID)).rejects.toMatchObject({ status: 403 });
  });
});

describe("products", () => {
  it("creates, reads, updates and archives", async () => {
    const created = await staff(
      "POST",
      "/api/products",
      productInput({ name: "Rosé Band", costPrice: 40_000 }),
    );
    expect(created.status).toBe(201);
    expect(created.data).toMatchObject({
      slug: "rose-band",
      costPrice: 40_000,
      stockQuantity: 3,
      version: 0,
    });
    expect(revalidateTag).toHaveBeenCalledWith("catalogue", { expire: 0 });

    const path = `/api/products/${created.data.id}`;
    expect((await call("GET", path)).data).toMatchObject({ name: "Rosé Band", price: 100_000, available: 3 });

    const updated = await staff("PATCH", path, { salePrice: 80_000 });
    expect(updated.data).toMatchObject({ name: "Rosé Band", salePrice: 80_000, costPrice: 40_000 });
    expect((await call("GET", path)).data).toMatchObject({ price: 80_000, compareAt: 100_000 });

    expect((await staff("DELETE", path)).data.status).toBe("archived");
    expect((await call("GET", path)).status).toBe(404);
    expect((await staff("GET", `/api/admin/products/${created.data.id}`)).data.status).toBe("archived");
  });

  it("shows the public only published products in visible categories, without internal fields", async () => {
    const shown = await createProduct({ costPrice: 1, variants: [{ sku: "MANY", stockQuantity: 500 }] });
    const draft = await createProduct({ status: "draft" });
    const hiddenCategory = await createCategory({ name: "Hidden", active: false });
    const hidden = await createProduct({ categoryId: hiddenCategory.id });

    const list = await call("GET", "/api/products");
    expect(list.data.items.map(({ id }) => id)).toEqual([shown.id]);
    expect(list.data.items[0].available).toBe(10); // The cart limit, not the real 500.
    expect(JSON.stringify(list.data)).not.toMatch(/cost|stockQuantity|derived|status|sku/i);
    for (const { id } of [draft, hidden]) expect((await call("GET", `/api/products/${id}`)).status).toBe(404);
    expect(
      (await call("GET", `/api/products?q=${encodeURIComponent(draft.name)}`)).data.items,
    ).not.toContainEqual(expect.objectContaining({ id: draft.id }));
    expect((await staff("GET", "/api/admin/products")).data.pagination.total).toBe(3);
    expect((await staff("GET", "/api/admin/products?status=draft")).data.items[0].id).toBe(draft.id);
  });

  it("refuses a duplicate web address or SKU, wherever the SKU is", async () => {
    const first = await createProduct({ slug: "taken", sku: "MAIN-1" });
    const other = await createProduct();
    const slug = await staff("POST", "/api/products", productInput({ slug: "taken" }));
    expect([slug.status, slug.error.details[0].field]).toEqual([409, "slug"]);
    for (const sku of ["main-1", first.variants[0].sku]) {
      const result = await staff("POST", "/api/products", productInput({ variants: [{ sku }] }));
      expect([result.status, result.error.details[0].field]).toEqual([409, "sku"]);
    }
    expect((await staff("PATCH", `/api/products/${other.id}`, { slug: "taken" })).status).toBe(409);
    expect((await staff("GET", "/api/admin/products")).data.pagination.total).toBe(2);
  });

  it("allows any number of products without a SKU of their own", async () => {
    await createProduct();
    await createProduct({ sku: null });
    expect((await call("GET", "/api/products")).data.pagination.total).toBe(2);
  });

  it.each([
    ["a decimal price", { price: 10.5 }, "price"],
    ["a negative price", { price: -1 }, "price"],
    ["a sale above the price", { salePrice: 200_000 }, "salePrice"],
    ["no variants", { variants: [] }, "variants"],
    ["negative stock", { variants: [{ sku: "NEG", stockQuantity: -1 }] }, "variants.0.stockQuantity"],
    ["an unknown field", { isAdmin: true }, ""],
    ["an image from another site", { images: [{ url: "https://example.com/a.jpg" }] }, "images.0.url"],
    ["a malformed category ID", { categoryId: "nope" }, "categoryId"],
    ["a category that does not exist", { categoryId: "01234567-89ab-7def-8123-456789abcdef" }, "categoryId"],
  ])("refuses %s", async (_name, rest, field) => {
    const { status, error } = await staff("POST", "/api/products", productInput(rest));
    expect([status, error.code, error.details[0].field]).toEqual([422, "VALIDATION_ERROR", field]);
  });

  it("refuses a malformed ID and reports a missing product", async () => {
    expect((await call("GET", "/api/products/not-an-id")).status).toBe(422);
    expect((await call("GET", "/api/products/01234567-89ab-7def-8123-456789abcdef")).error.code).toBe(
      "NOT_FOUND",
    );
  });

  it("keeps variant IDs on update, and refuses an ID from elsewhere", async () => {
    const product = await createProduct();
    const path = `/api/products/${product.id}`;
    const [{ id, sku, attributes }] = product.variants;
    const kept = await staff("PATCH", path, { variants: [{ id, sku, attributes, price: 5 }] });
    expect(kept.data.variants[0]).toMatchObject({ id, price: 5, stockQuantity: 3 });
    // A form can be out of date, so a product edit never writes a stock count.
    const counted = { variants: [{ id, sku, attributes, stockQuantity: 9 }] };
    expect((await staff("PATCH", path, counted)).error.details[0].field).toBe("variants.0.stockQuantity");
    expect((await call("GET", path)).data.available).toBe(3);
    const foreign = { id: "01234567-89ab-7def-8123-456789abcdef", sku: "OTHER" };
    expect((await staff("PATCH", path, { variants: [foreign] })).status).toBe(422);
  });

  it("refuses an update based on an old version", async () => {
    const { id, version } = await createProduct();
    expect((await staff("PATCH", `/api/products/${id}`, { version, name: "First" })).status).toBe(200);
    expect((await staff("PATCH", `/api/products/${id}`, { version, name: "Second" })).status).toBe(409);
  });

  it("answers a variant's own price and says when prices differ", async () => {
    const { id } = await createProduct({
      variants: [
        { sku: "V-1", attributes: [{ name: "Size", value: "S" }], stockQuantity: 1 },
        { sku: "V-2", attributes: [{ name: "Size", value: "L" }], price: 150_000 },
      ],
    });
    const { data } = await call("GET", `/api/products/${id}`);
    expect(data).toMatchObject({ price: 100_000, priceVaries: true, variantLabel: "Size" });
    expect(data.variants.map(({ price, available }) => [price, available])).toEqual([
      [100_000, 1],
      [150_000, 0],
    ]);
  });
});

describe("search, filters, sorting and pages", () => {
  beforeEach(async () => {
    const chains = (await createCategory({ name: "Necklaces" })).id;
    const inStock = (sku, stockQuantity = 2) => [{ sku, stockQuantity }];
    await createProduct({ name: "Desert hoop", price: 300, tags: ["turquoise"], variants: inStock("DES-1") });
    await createProduct({ name: "amber ring", price: 100, featured: true, variants: inStock("AMB-1", 0) });
    await createProduct({
      name: "Birch ring",
      price: 500,
      salePrice: 200,
      stone: "green",
      variants: inStock("BIR-1"),
    });
    await createProduct({
      name: "Night chain",
      price: 400,
      categoryId: chains,
      description: "Sits close to the collarbone.",
      collection: "after-dark",
      variants: inStock("NIG-1"),
    });
  });
  const list = async (query) => names(await call("GET", `/api/products?${query}`));

  it.each([
    ["the beginning of a word", "q=turq", ["Desert hoop"]],
    ["a description", "q=collarbone", ["Night chain"]],
    ["a SKU in any case", "q=bir-1", ["Birch ring"]],
    ["a plural category name", "q=necklaces", ["Night chain"]],
    ["every word given", "q=night+ring", []],
    ["pattern characters as plain text", "q=.*", []],
  ])("search matches %s", async (_name, query, expected) => expect(await list(query)).toEqual(expected));

  it.each([
    ["category=necklaces", ["Night chain"]],
    ["collection=after-dark", ["Night chain"]],
    ["stone=green", ["Birch ring"]],
    ["tag=turquoise", ["Desert hoop"]],
    ["sale=true", ["Birch ring"]],
    ["featured=true", ["amber ring"]],
    ["availability=sold-out", ["amber ring"]],
    ["minPrice=200&maxPrice=300&sort=price-asc", ["Birch ring", "Desert hoop"]],
    ["category=rings&availability=in-stock&sort=price-desc", ["Desert hoop", "Birch ring"]],
  ])("filters by %s", async (query, expected) => expect(await list(query)).toEqual(expected));

  it.each([
    ["featured", ["amber ring", "Night chain", "Birch ring", "Desert hoop"]],
    ["newest", ["Night chain", "Birch ring", "amber ring", "Desert hoop"]],
    ["oldest", ["Desert hoop", "amber ring", "Birch ring", "Night chain"]],
    ["price-asc", ["amber ring", "Birch ring", "Desert hoop", "Night chain"]],
    ["price-desc", ["Night chain", "Desert hoop", "Birch ring", "amber ring"]],
    ["name", ["amber ring", "Birch ring", "Desert hoop", "Night chain"]],
  ])("sorts by %s", async (sort, expected) => expect(await list(`sort=${sort}`)).toEqual(expected));

  it("pages through everything once, even when prices are equal", async () => {
    for (let n = 0; n < 5; n += 1) await createProduct({ price: 100 });
    const pages = await Promise.all(
      [1, 2, 3].map((page) => call("GET", `/api/products?sort=price-asc&pageSize=4&page=${page}`)),
    );
    expect(new Set(pages.flatMap(names)).size).toBe(9);
    expect(pages[1].data.pagination).toEqual({
      page: 2,
      pageSize: 4,
      total: 9,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(pages[2].data.pagination).toMatchObject({ hasNextPage: false, hasPreviousPage: true });
    expect((await call("GET", "/api/products?page=9")).data.items).toEqual([]);
  });

  it.each([
    "pageSize=1000",
    "page=0",
    "sort=__proto__",
    "minPrice=1.5",
    "nonsense=1",
    "category=missing",
    "ids=1",
  ])("refuses %s", async (query) => expect((await call("GET", `/api/products?${query}`)).status).toBe(422));

  it("answers the cart by ID", async () => {
    const [first] = (await call("GET", "/api/products?q=desert")).data.items;
    expect(await list(`ids=${first.id},01234567-89ab-7def-8123-456789abcdef`)).toEqual(["Desert hoop"]);
  });
});

describe("categories", () => {
  it("creates nested categories, and counts products of the whole branch", async () => {
    const parent = await createCategory({ name: "Jewellery" });
    await staff("PATCH", `/api/categories/${rings}`, { parentId: parent.id });
    await createProduct();
    const { items } = (await call("GET", "/api/categories")).data;
    expect(items.map(({ slug, count, parent: up }) => [slug, count, up?.slug ?? null])).toEqual([
      ["jewellery", 1, null],
      ["rings", 1, "jewellery"],
    ]);
    expect(names(await call("GET", "/api/products?category=jewellery"))).toHaveLength(1);

    await staff("PATCH", `/api/categories/${parent.id}`, { active: false });
    expect((await call("GET", "/api/categories")).data.items).toEqual([]);
    expect(names(await call("GET", "/api/products"))).toEqual([]);
    expect((await staff("GET", "/api/admin/categories")).data.items).toHaveLength(2);
  });

  it("refuses duplicates, loops, missing parents and a fourth level", async () => {
    expect((await staff("POST", "/api/categories", { name: "Rings" })).status).toBe(409);
    const second = await createCategory({ name: "Two", parentId: rings });
    const third = await createCategory({ name: "Three", parentId: second.id });
    const attempts = [
      ["POST", "/api/categories", { name: "Four", parentId: third.id }],
      ["PATCH", `/api/categories/${rings}`, { parentId: third.id }],
      ["PATCH", `/api/categories/${rings}`, { parentId: rings }],
      ["POST", "/api/categories", { name: "Lost", parentId: "01234567-89ab-7def-8123-456789abcdef" }],
    ];
    for (const attempt of attempts) {
      const { status, error } = await staff(...attempt);
      expect([status, error.details[0].field]).toEqual([422, "parentId"]);
    }
  });

  it("is not deleted while products, archived ones included, or subcategories use it", async () => {
    const product = await createProduct();
    await staff("DELETE", `/api/products/${product.id}`);
    expect((await staff("DELETE", `/api/categories/${rings}`)).status).toBe(409);
    expect((await staff("GET", `/api/admin/products/${product.id}`)).status).toBe(200);

    const parent = await createCategory({ name: "Parent" });
    const child = await createCategory({ name: "Child", parentId: parent.id });
    expect((await staff("DELETE", `/api/categories/${parent.id}`)).status).toBe(409);
    expect((await staff("DELETE", `/api/categories/${child.id}`)).status).toBe(200);
    expect((await staff("DELETE", `/api/categories/${parent.id}`)).status).toBe(200);
    expect((await call("GET", `/api/categories/${parent.id}`)).status).toBe(404);
  });

  it("never leaves a product without its category when both change at once", async () => {
    for (let n = 0; n < 8; n += 1) {
      const { id } = await createCategory({ name: `Race ${n}` });
      const [created, deleted] = await Promise.all([
        staff("POST", "/api/products", productInput({ categoryId: id })),
        staff("DELETE", `/api/categories/${id}`),
      ]);
      expect([created.status, deleted.status].sort()).toEqual(
        created.status === 201 ? [201, 409] : [200, 422],
      );
    }
  });
});

describe("indexes", () => {
  const category = "00000000-0000-7000-8000-000000000001";
  const live = "status = 'published'";

  /** The plan with table scans and sorting made expensive, as they are once the table is large. */
  async function plan(where, order) {
    const [, , rows] = await db.$transaction([
      db.$executeRaw`SET LOCAL enable_seqscan = off`,
      db.$executeRaw`SET LOCAL enable_sort = off`,
      db.$queryRawUnsafe(
        `EXPLAIN SELECT id FROM products WHERE ${where} ${order ? `ORDER BY ${order}` : ""} LIMIT 24`,
      ),
    ]);
    return rows.map((row) => row["QUERY PLAN"]).join("\n");
  }

  it.each([
    ["shop", live, 'featured DESC, "createdAt" DESC, id DESC'],
    ["newest", live, '"createdAt" DESC, id DESC'],
    ["price, high to low", live, '"lowestPrice" DESC, id DESC'],
    ["name", live, '"nameKey", id'],
    ["a category", `${live} AND "categoryId" = '${category}'`, 'featured DESC, "createdAt" DESC, id DESC'],
    ["a category by price", `${live} AND "categoryId" = '${category}'`, '"lowestPrice", id'],
    [
      "a collection",
      `${live} AND "collectionSlug" = 'after-dark'`,
      'featured DESC, "createdAt" DESC, id DESC',
    ],
  ])("serve %s without scanning the table or sorting", async (_name, where, order) => {
    const text = await plan(where, order);
    expect(text).toMatch(/Index (Only )?Scan/);
    expect(text).not.toMatch(/Seq Scan|Sort/);
  });

  it.each([
    ["search", `"searchText" LIKE '% turq%'`, "products_searchText_idx"],
    ["tags", "tags @> ARRAY['gift']", "products_tags_idx"],
  ])("serve %s", async (_name, where, index) => expect(await plan(where)).toContain(index));
});

describe("database rules", () => {
  it.each([
    ["a negative price", { price: -1 }],
    ["a sale above the price", { salePrice: 100_001 }],
  ])("refuse %s even when the code is bypassed", async (_name, data) => {
    const { id } = await createProduct();
    await expect(db.product.update({ where: { id }, data })).rejects.toThrow();
  });

  it("keep prices above 21 million naira exact", async () => {
    const { id } = await createProduct({ price: 99_999_999_999 });
    expect((await call("GET", `/api/products/${id}`)).data.price).toBe(99_999_999_999);
  });
});
