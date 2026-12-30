import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import * as catalogue from "@/server/modules/catalogue";

/*
 * Cached catalogue reads for pages. The lifetimes are in
 * next.config.mjs: at most about a minute old, or fresh at once after a change
 * made through the API. Filtered lists, the cart and the API are never cached.
 */
const TAG = "catalogue";

export async function getCategories() {
  "use cache";
  cacheLife("catalogue");
  cacheTag(TAG);
  return catalogue.listCategories();
}

export async function getProductPage(slug) {
  "use cache";
  cacheLife("stock");
  cacheTag(TAG);
  const product = await catalogue.findProductBySlug(slug);
  return product && { product, related: await catalogue.listRelated(product) };
}

export async function getProductSlugs() {
  "use cache";
  cacheLife("catalogue");
  cacheTag(TAG);
  return catalogue.listProductSlugs();
}

export async function getHomepage(campaignSlug) {
  "use cache";
  cacheLife("catalogue");
  cacheTag(TAG);
  const [featured, counts, campaign] = await Promise.all([
    catalogue.listProducts({ featured: true, pageSize: 8 }),
    catalogue.countByCollection(),
    catalogue.findProductBySlug(campaignSlug),
  ]);
  return { featured: featured.items, counts, campaign };
}

export async function getCollectionCounts() {
  "use cache";
  cacheLife("catalogue");
  cacheTag(TAG);
  return catalogue.countByCollection();
}

export async function getStones(scope) {
  "use cache";
  cacheLife("catalogue");
  cacheTag(TAG);
  return catalogue.listStones(scope);
}

/** Call after every change. The next visit to any catalogue page waits for new data. */
export const refreshCatalogue = () => revalidateTag(TAG, { expire: 0 });
