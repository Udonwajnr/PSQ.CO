import Link from "next/link";
import { Price } from "@/components/storefront/products/price";
import { ProductImage } from "@/components/storefront/products/product-image";
import { Loupe } from "@/components/storefront/home/loupe";
import { Photo } from "@/components/storefront/motion/photo";

/**
 * PLACEHOLDER CAMPAIGN: one piece against one image. "Look closer" is meant literally: a mouse over the
 * piece becomes a loupe. Without the piece, the image stands alone.
 */
export function CampaignBanner({ product }) {
  return (
    <section
      aria-labelledby="campaign-title"
      className="relative overflow-hidden bg-foreground text-background"
    >
      <Photo
        src="/images/campaign/magenta-eye-wide.webp"
        alt="Close view of an eye with shimmering magenta shadow"
        sizes="(min-width: 768px) 100vw, 180vw"
        parallax
        className="absolute! inset-0 brightness-[0.62]"
      />
      <div className="relative page-gutter">
        <div className="mx-auto grid min-h-[44rem] max-w-page grid-cols-6 content-between gap-x-4 gap-y-10 py-8 md:min-h-[min(56rem,92svh)] md:grid-cols-12 md:gap-x-6 md:py-12">
          <h2 id="campaign-title" className="col-span-6 type-display md:col-span-8" data-motion="title">
            Look closer
          </h2>
          {product ? (
            <Link
              href={`/products/${product.slug}`}
              className="group col-span-4 col-start-3 text-foreground md:col-span-3 md:col-start-10"
            >
              <span className="relative block aspect-[5/6] overflow-hidden bg-background">
                <Loupe
                  src={product.images[0]?.url}
                  className="absolute inset-0 cursor-crosshair overflow-hidden"
                >
                  <ProductImage image={product.images[0]} sizes="(min-width: 768px) 25vw, 66vw" />
                </Loupe>
                <span className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap justify-between gap-x-3">
                  <span className="lowercase underline-offset-4 group-hover:underline">{product.name}</span>
                  <Price product={product} />
                </span>
              </span>
            </Link>
          ) : null}
          <p className="col-span-4 type-note md:col-span-3">
            One square stone, set where the light has to go through it.
          </p>
          <div className="col-span-6 md:col-span-7 md:col-start-6">
            <Link
              href="/collections/after-dark"
              className="inline-flex h-13 items-center bg-background px-7 whitespace-nowrap text-foreground lowercase transition-colors hover:bg-secondary"
            >
              See the After dark collection
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
