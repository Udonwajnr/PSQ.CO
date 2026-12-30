import { siteConfig } from "@/config/site";

/** Private pages also say noindex themselves; this saves crawlers the visit. */
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/account", "/checkout", "/order/", "/payment/"],
    },
    sitemap: new URL("/sitemap.xml", siteConfig.url).href,
  };
}
