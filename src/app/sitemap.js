import { collections } from "@/config/collections";
import { siteConfig } from "@/config/site";
import { posts } from "@/content/blog";
import { getCategories, getProductSlugs } from "@/server/cache/catalogue";

const pages = ["/", "/shop", "/about", "/blog", "/contact", "/delivery-and-returns", "/faq", "/size-guide"];

/** Everything a search engine should know about. It follows the catalogue, at most a minute behind. */
export default async function sitemap() {
  const [categories, products] = await Promise.all([getCategories(), getProductSlugs()]);
  const entry = (path, more) => ({ url: new URL(path, siteConfig.url).href, ...more });
  return [
    ...pages.map((path) => entry(path)),
    ...(siteConfig.legalApproved ? ["/privacy", "/terms"] : []).map((path) => entry(path)),
    ...categories.map(({ slug }) => entry(`/shop/${slug}`)),
    ...collections.map(({ slug }) => entry(`/collections/${slug}`)),
    ...products.map((slug) => entry(`/products/${slug}`)),
    ...posts.map(({ slug, published }) => entry(`/blog/${slug}`, { lastModified: published })),
  ];
}
