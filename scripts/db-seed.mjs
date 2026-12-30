/**
 * Loads the SAMPLE catalogue for development:
 *
 *   npm run db:seed
 *
 * It adds what is missing and never changes or removes anything. The products
 * are invented, so it refuses any database that is not on this computer unless
 * you add `-- --remote`. Never use that on the live store.
 */
import { getServerEnv } from "@/config/env";
import { PERMISSIONS } from "@/server/auth/permissions";
import { disconnectFromDatabase } from "@/server/db/connection";
import {
  createCategory,
  createCategorySchema,
  createProduct,
  createProductSchema,
  listAllCategories,
} from "@/server/modules/catalogue";
import { categories } from "./seed/categories.js";
import { products } from "./seed/products.js";
import { toSeedProduct } from "./seed/to-product.js";

const actor = { id: null, permissions: PERMISSIONS };
const env = getServerEnv();
const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(env.DATABASE_URL).hostname);

if ((!isLocal || env.NODE_ENV === "production") && !process.argv.includes("--remote")) {
  process.stderr.write("Refused: this is not a local database. The sample products are invented.\n");
  process.exit(1);
}

try {
  const categoryIds = new Map((await listAllCategories(actor)).map(({ slug, id }) => [slug, id]));
  let added = 0;
  for (const [displayOrder, category] of categories.entries()) {
    if (categoryIds.has(category.slug)) continue;
    const { id } = await createCategory(actor, createCategorySchema.parse({ ...category, displayOrder }));
    categoryIds.set(category.slug, id);
    added += 1;
  }
  process.stdout.write(`Categories: ${added} added, ${categories.length - added} already there.\n`);

  // Backwards, so the first in the file is the newest and leads the shop page.
  added = 0;
  for (const product of products.toReversed()) {
    const input = createProductSchema.parse(toSeedProduct(product, categoryIds.get(product.category)));
    try {
      await createProduct(actor, input);
      added += 1;
    } catch (error) {
      if (error.code !== "CONFLICT") throw error; // Its SKU or address is taken, so it is there.
    }
  }
  process.stdout.write(`Products: ${added} added, ${products.length - added} already there.\n`);
} finally {
  await disconnectFromDatabase();
}
