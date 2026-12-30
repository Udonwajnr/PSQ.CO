import { z } from "zod";
import { collections } from "@/config/collections";
import { siteConfig } from "@/config/site";
import { sorts, stones } from "@/lib/catalogue";
import { idSchema, imageFields, requiredText, slug, text } from "./schema.shared";

export const MAX_PAGE_SIZE = 60;
const MAX_AMOUNT = 100_000_000_000; // One billion naira, in kobo.

const money = z.int("Send money as a whole number of minor units.").min(0).max(MAX_AMOUNT);
const sku = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9._-]{1,63}$/, "Use 2 to 64 letters, numbers, dots, hyphens or underscores.");
const millimetres = z.number().min(0).max(100_000);

const variant = z.strictObject({
  /** Send the existing ID to keep a variant's identity: saved carts point at it. */
  id: idSchema.optional(),
  sku,
  attributes: z
    .array(z.strictObject({ name: requiredText(40), value: requiredText(60) }))
    .max(5)
    .default([]),
  price: money.nullable().default(null),
  salePrice: money.nullable().default(null),
  /** Opening stock of a new variant. Afterwards stock changes in the inventory only. */
  stockQuantity: z.int().min(0).max(1_000_000).optional(),
  active: z.boolean().default(true),
});

const image = z.strictObject({
  ...imageFields,
  isMain: z.boolean().default(false),
  pale: z.boolean().default(false),
});

const fields = {
  name: requiredText(120),
  slug,
  shortDescription: text(300),
  description: text(5000),
  sku: sku.nullable(),
  brand: requiredText(80),
  categoryId: idSchema,
  collection: z.enum(collections.map((collection) => collection.slug)).nullable(),
  tags: z
    .array(slug)
    .max(30)
    .transform((tags) => [...new Set(tags)]),
  stone: z.enum(stones.map((stone) => stone.id)),
  materials: text(300),
  status: z.enum(["draft", "published", "archived"]),
  featured: z.boolean(),
  price: money,
  salePrice: money.nullable(),
  currency: z.literal(siteConfig.currency),
  costPrice: money.nullable(),
  /** In display order. The first is the main one unless another says isMain. */
  images: z
    .array(image)
    .max(20)
    .refine(
      (images) => images.filter(({ isMain }) => isMain).length <= 1,
      "Only one image can be the main one.",
    ),
  variants: z.array(variant).min(1, "A product needs at least one variant.").max(100),
  weightGrams: z.number().min(0).max(1_000_000).nullable(),
  dimensionsMm: z
    .strictObject({ length: millimetres, width: millimetres, height: millimetres })
    .partial()
    .nullable(),
  seoTitle: text(70).nullable(),
  seoDescription: text(170).nullable(),
};

export const createProductSchema = z
  .strictObject(fields)
  .partial()
  .required({ name: true, categoryId: true, price: true, variants: true });

export const updateProductSchema = z.strictObject({
  ...z.strictObject(fields).partial().shape,
  /** The version last read. Sending it turns a clash with another editor into a 409. */
  version: z.int().min(0).optional(),
});

const digits = (max) =>
  z
    .string()
    .regex(/^\d{1,12}$/, "Use a whole number.")
    .transform(Number)
    .refine((value) => value <= max, `Use ${max} or less.`);
const flag = z.enum(["true", "false"]).transform((value) => value === "true");

const listFields = {
  q: text(100),
  category: slug,
  collection: slug,
  stone: z.enum(stones.map((stone) => stone.id)),
  tag: slug,
  minPrice: digits(MAX_AMOUNT),
  maxPrice: digits(MAX_AMOUNT),
  availability: z.enum(["in-stock", "sold-out"]),
  featured: flag,
  sale: flag,
  sort: z.enum(sorts.map((sort) => sort.id)),
  page: digits(1000).refine((page) => page >= 1, "Pages start at 1."),
  pageSize: digits(MAX_PAGE_SIZE).refine((size) => size >= 1, "Ask for at least 1."),
};
const inOrder = [
  ({ minPrice = 0, maxPrice = Infinity }) => minPrice <= maxPrice,
  { path: ["minPrice"], message: "The minimum price is above the maximum." },
];

/** Unknown names are refused, so a misspelt filter never looks like "everything matches". */
export const listProductsSchema = z
  .strictObject({
    ...listFields,
    /** Up to 50 IDs separated by commas: how the cart asks for current prices and stock. */
    ids: z
      .string()
      .transform((value) => value.split(","))
      .pipe(z.array(idSchema).min(1).max(50)),
  })
  .partial()
  .refine(...inOrder);

export const adminListProductsSchema = z
  .strictObject({ ...listFields, status: fields.status })
  .partial()
  .refine(...inOrder);
