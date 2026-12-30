import "../globals.css";
import { siteConfig } from "@/config/site";
import { fontVariables } from "@/lib/fonts";
import { getCategories } from "@/server/cache/catalogue";
import { SkipLink } from "@/components/shared/skip-link";
import { AddedNotice } from "@/components/storefront/layout/added-notice";
import { CartDrawer } from "@/components/storefront/layout/cart-drawer";
import { SiteFooter } from "@/components/storefront/layout/site-footer";
import { SiteHeader } from "@/components/storefront/layout/site-header";

export const metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: siteConfig.name, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  openGraph: { type: "website", siteName: siteConfig.name, locale: siteConfig.locale.replace("-", "_") },
  twitter: { card: "summary_large_image" },
};

export const viewport = { themeColor: "#ffffff" };

export default async function StorefrontLayout({ children }) {
  const categories = (await getCategories())
    .filter((category) => !category.parent)
    .map(({ slug, name, count }) => ({ slug, name, count }));

  return (
    <html lang="en" data-surface="storefront" className={fontVariables}>
      <body className="flex min-h-dvh flex-col">
        <SkipLink />
        <SiteHeader categories={categories} />
        <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {children}
        </main>
        <SiteFooter categories={categories} />
        <CartDrawer />
        <AddedNotice />
      </body>
    </html>
  );
}
