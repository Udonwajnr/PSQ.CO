import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { JsonLd } from "@/components/storefront/json-ld";
import { MotionScope } from "@/components/storefront/motion/motion-scope";
import { ProductDetails } from "@/components/storefront/products/product-details";
import { ProductGallery } from "@/components/storefront/products/product-gallery";
import { RelatedProducts } from "@/components/storefront/products/related-products";
import { getCategories, getProductPage, getProductSlugs } from "@/server/cache/catalogue";

// Rendered before the response starts, so an unknown address is a real 404. A
// product added later gets its page on the first visit.
export const ensureStatic = "navigation";
// The whole page is static, so wait for it rather than flash a placeholder.
export const instant = false;

export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  // Next.js needs at least one page to check. With no products, that one is a 404.
  return (slugs.length > 0 ? slugs : ["no-products-yet"]).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { product } = (await getProductPage(slug)) ?? {};
  if (!product) return {};
  const title = product.seoTitle ?? product.name;
  const description = product.seoDescription ?? product.shortDescription;
  return {
    title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      siteName: siteConfig.name,
      title,
      description,
      images: product.images.slice(0, 1).map(({ url, alt }) => ({ url, alt })),
    },
  };
}

/** For search engines. The price is the one on the page, in naira, and never decides what anyone pays. */
const describe = (product) => ({
  "@type": "Product",
  name: product.name,
  description: product.shortDescription,
  image: product.images.map(({ url }) => new URL(url, siteConfig.url).href),
  ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
  offers: {
    "@type": "Offer",
    url: new URL(`/products/${product.slug}`, siteConfig.url).href,
    price: (product.price / 100).toFixed(2),
    priceCurrency: product.currency,
    availability: `https://schema.org/${product.available > 0 ? "InStock" : "OutOfStock"}`,
  },
});

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const [page, categories] = await Promise.all([getProductPage(slug), getCategories()]);
  if (!page) notFound();
  const { product, related } = page;
  const category = categories.find((candidate) => candidate.slug === product.category?.slug);
  const parents = category ? [...category.trail, category] : [];

  return (
    <MotionScope>
      <JsonLd data={describe(product)} />
      <div className="page-gutter">
        <div className="mx-auto max-w-page">
          <Breadcrumbs
            trail={[
              { label: "Shop", href: "/shop" },
              ...parents.map((parent) => ({ label: parent.name, href: `/shop/${parent.slug}` })),
            ]}
            current={product.name}
          />
          <div className="mt-2 grid items-start gap-x-6 gap-y-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ProductGallery key={product.id} slug={product.slug} images={product.images} />
            </div>
            <div className="lg:sticky lg:top-24 lg:col-span-5">
              <ProductDetails key={product.id} product={product} />
            </div>
          </div>
        </div>
      </div>
      <RelatedProducts products={related} />
    </MotionScope>
  );
}
