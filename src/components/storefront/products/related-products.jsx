import { Photo } from "@/components/storefront/motion/photo";
import { ProductFrame } from "@/components/storefront/products/product-frame";
import { ProductImage } from "@/components/storefront/products/product-image";
import { ProductLink } from "@/components/storefront/products/product-link";
import { Price } from "@/components/storefront/products/price";

const offsets = ["", "md:mt-16", "md:mt-32 max-md:hidden"];

/** "You may like" over the close-up photograph, from the product page reference. */
export function RelatedProducts({ products }) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="related-title" className="page-gutter pt-24 md:pt-32">
      <div className="relative mx-auto max-w-page overflow-hidden bg-foreground text-background">
        <Photo
          src="/images/campaign/magenta-eye-wide.webp"
          alt=""
          sizes="(min-width: 768px) 96vw, 200vw"
          parallax
          className="absolute! inset-0 brightness-[0.62]"
        />
        <div className="relative grid gap-10 p-5 md:min-h-[40rem] md:grid-cols-12 md:gap-6 md:p-10">
          <h2 id="related-title" className="type-display md:col-span-5" data-motion="title">
            You may like
          </h2>
          <ul className="grid grid-cols-2 gap-4 max-md:mt-40 md:col-span-7 md:grid-cols-3 md:gap-6">
            {products.map((product, index) => (
              <li key={product.slug} className={offsets[index]}>
                <ProductLink
                  product={{ slug: product.slug, images: product.images.slice(0, 1) }}
                  className="group block"
                >
                  <ProductFrame
                    slug={product.slug}
                    className="relative isolate block aspect-[5/6] overflow-hidden bg-muted"
                  >
                    <ProductImage
                      image={product.images[0]}
                      alt=""
                      sizes="(min-width: 768px) 18vw, 45vw"
                      className="transition-[scale] duration-1000 ease-settle group-hover:scale-105"
                    />
                  </ProductFrame>
                  <span className="mt-3 block leading-tight lowercase underline-offset-4 group-hover:underline">
                    {product.name}
                  </span>
                  <Price product={product} />
                </ProductLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
