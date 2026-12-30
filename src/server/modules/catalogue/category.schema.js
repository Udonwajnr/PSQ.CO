import { z } from "zod";
import { idSchema, imageFields, requiredText, slug, text } from "./schema.shared";

const fields = {
  name: requiredText(80),
  slug,
  description: text(500),
  image: z.strictObject(imageFields).nullable(),
  parentId: idSchema.nullable(),
  active: z.boolean(),
  displayOrder: z.int().min(0).max(10_000),
  seoTitle: text(70).nullable(),
  seoDescription: text(170).nullable(),
};

export const updateCategorySchema = z.strictObject(fields).partial();
/** Without a slug, one is made from the name. */
export const createCategorySchema = updateCategorySchema.required({ name: true });
