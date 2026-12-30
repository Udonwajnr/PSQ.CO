import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { collections } from "@/config/collections";
import { stockStatus } from "@/lib/catalogue";
import { changeListing, isFiltered, listingHref, readListing, toProductQuery } from "@/lib/listing";
import { buildTree, height, withDescendants } from "@/server/modules/catalogue/category.tree";
import { deriveFields, priceOf } from "@/server/modules/catalogue/product.rules";
import { slugify, toWords } from "@/server/modules/catalogue/text";
import { categories } from "../../scripts/seed/categories.js";
import { products } from "../../scripts/seed/products.js";
import { toSeedProduct } from "../../scripts/seed/to-product.js";

const ID = "01234567-89ab-7def-8123-456789abcdef";

describe("sample data", () => {
  let createProductSchema;
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://localhost/test");
    ({ createProductSchema } = await import("@/server/modules/catalogue/product.schema"));
  });

  it.each(products)("$slug is a valid product and its images exist", (product) => {
    const input = createProductSchema.parse(toSeedProduct(product, ID));
    expect(() => deriveFields(input)).not.toThrow();
    expect(categories.map(({ slug }) => slug)).toContain(product.category);
    for (const { url } of input.images) expect(existsSync(`public${url}`), url).toBe(true);
  });

  it("has unique slugs and SKUs, and no empty collection", () => {
    const skus = products.flatMap((product) => toSeedProduct(product, ID).variants.map(({ sku }) => sku));
    expect(new Set(skus).size).toBe(skus.length);
    expect(new Set(products.map(({ slug }) => slug)).size).toBe(products.length);
    for (const { slug } of collections)
      expect(products.some(({ collection }) => collection === slug)).toBe(true);
  });
});

describe("prices", () => {
  const product = { price: 1000, salePrice: 800 };

  it.each([
    ["inherits the product's sale", {}, { price: 800, compareAt: 1000 }],
    ["uses its own price without the product's sale", { price: 1500 }, { price: 1500, compareAt: null }],
    ["uses its own price and sale", { price: 1500, salePrice: 1200 }, { price: 1200, compareAt: 1500 }],
    ["can have a sale of its own", { salePrice: 700 }, { price: 700, compareAt: 1000 }],
  ])("a variant %s", (_name, variant, expected) => {
    expect(priceOf(product, variant)).toEqual(expected);
  });
});

describe("deriveFields", () => {
  const variant = (sku, value, rest = {}) => ({
    sku,
    attributes: [{ name: "Size", value }],
    active: true,
    ...rest,
  });
  const product = (rest) => ({ name: "Rosé ring", price: 1000, stone: "none", tags: [], ...rest });

  it("ignores inactive variants for the price", () => {
    const fields = deriveFields(
      product({
        variants: [variant("A", "50"), variant("B", "52", { active: false, price: 1 })],
      }),
    );
    expect(fields).toMatchObject({ lowestPrice: 1000, onSale: false });
    expect(fields.searchText).toBe(" rose ring a b");
  });

  it.each([
    ["a sale above the price", { salePrice: 1000, variants: [variant("A", "50")] }],
    ["a repeated SKU", { variants: [variant("A", "50"), variant("A", "52")] }],
    ["a product SKU repeated by a variant", { sku: "A", variants: [variant("A", "50")] }],
    ["repeated attributes", { variants: [variant("A", "50"), variant("B", "50")] }],
    ["a variant sale above its price", { variants: [variant("A", "50", { price: 5, salePrice: 9 })] }],
  ])("refuses %s", (_name, rest) => {
    expect(() => deriveFields(product(rest))).toThrow(expect.objectContaining({ code: "VALIDATION_ERROR" }));
  });
});

describe("category tree", () => {
  const tree = buildTree([
    { id: "gold", parentId: "rings", active: true },
    { id: "rings", parentId: "jewellery", active: false },
    { id: "jewellery", parentId: null, active: true },
  ]);

  it("hides everything under an inactive category", () => {
    expect([...tree.values()].filter(({ visible }) => visible).map(({ id }) => id)).toEqual(["jewellery"]);
  });

  it("knows each branch and its height", () => {
    expect(withDescendants(tree.get("jewellery")).map(({ id }) => id)).toEqual([
      "jewellery",
      "rings",
      "gold",
    ]);
    expect(height(tree.get("jewellery"))).toBe(3);
  });
});

describe("listing address", () => {
  it("ignores anything unknown or malformed", () => {
    expect(
      readListing({
        stone: "green",
        sort: "constructor",
        min: "-1",
        max: ["9", "10"],
        page: "0",
        $where: "1",
      }),
    ).toEqual({ stone: "green", max: "9" });
  });

  it("returns to page one when a filter changes, but not when the page does", () => {
    const listing = { stone: "green", page: "3" };
    expect(changeListing(listing, { sale: "1" })).toEqual({ stone: "green", sale: "1" });
    expect(changeListing(listing, { page: "4" })).toEqual({ stone: "green", page: "4" });
    expect(listingHref("/shop", changeListing(listing, { stone: undefined }))).toBe("/shop");
  });

  it("turns naira into kobo for the query", () => {
    expect(toProductQuery({ min: "1500", stock: "1", page: "2" })).toEqual({
      minPrice: 150000,
      availability: "in-stock",
      page: 2,
    });
    expect(isFiltered({ sort: "name", page: "2" })).toBe(false);
  });
});

describe("text and stock wording", () => {
  it("makes words and web addresses", () => {
    expect(toWords("Rosé, 18-carat")).toEqual(["rose", "18", "carat"]);
    expect(slugify("  Night & Day!  ")).toBe("night-day");
  });

  it.each([
    [0, "Sold out"],
    [1, "Only 1 left"],
    [5, "Only 5 left"],
    [6, "In stock"],
  ])("%i available reads %s", (available, label) => expect(stockStatus(available).label).toBe(label));
});
