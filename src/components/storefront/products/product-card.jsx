import { cn } from "cn";
import { getStone } from "@/lib/catalogue";
import { ProductFrame } from "@/components/storefront/products/product-frame";
import { ProductImage } from "@/components/storefront/products/product-image";
import { ProductLink } from "@/components/storefront/products/product-link";
import { Price } from "@/components/storefront/products/price";
import { QuickAdd } from "@/components/storefront/products/quick-add";
import { StockNote } from "@/components/storefront/products/stock-note";

/**
 * `overlay` prints the caption on the photograph (catalogue); otherwise it sits
 * below (homepage). `fill` stretches the photograph to the height of its row.
 * The product link covers the whole card, and quick add sits above it.
 */
export function ProductCard({
  product,
  sizes,
  overlay = false,
  fill = false,
  wipe = false,
  eager = false,
  className,
}) {
  const [image] = product.images;
  const onPale = !image || image.pale;
  const stone = getStone(product.stone);

  return (
    <article className={cn("group/card relative flex h-full flex-col", className)}>
      <div
        data-motion={wipe ? "wipe" : undefined}
        className={cn(
          "relative transition-[scale] duration-300 ease-settle group-active/card:scale-[0.985]",
          fill ? "aspect-[4/5] md:aspect-auto md:flex-1" : overlay ? "aspect-[4/5]" : "aspect-[12/13]",
        )}
      >
        <ProductFrame
          slug={product.slug}
          className="absolute inset-0 isolate block overflow-hidden bg-secondary"
        >
          <ProductImage
            image={image}
            sizes={sizes}
            loading={eager ? "eager" : "lazy"}
            className={cn(
              "transition-[scale] duration-1000 ease-settle group-hover/card:scale-105",
              image?.pale && "mix-blend-multiply",
            )}
          />
        </ProductFrame>
        {overlay && !onPale ? (
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-black/75 to-transparent" />
        ) : null}
      </div>
      <div
        className={cn(
          "flex flex-wrap items-end justify-between gap-x-3 leading-tight",
          overlay
            ? ["absolute inset-x-3 bottom-3 max-md:text-sm", onPale ? "text-foreground" : "text-background"]
            : "pt-2",
        )}
      >
        <h3 className={cn("font-normal lowercase", !overlay && "text-muted-foreground")}>
          <ProductLink
            product={{ slug: product.slug, images: product.images.slice(0, 1) }}
            className="underline-offset-4 group-hover/card:underline after:absolute after:inset-0"
          >
            {product.name}
          </ProductLink>
        </h3>
        <Price product={product} />
        <StockNote
          available={product.available}
          className={cn("basis-full pt-1 text-sm", !overlay && "text-muted-foreground")}
        />
        <p className="sr-only">
          {product.category?.name}, {stone.id === "none" ? "no stone" : `${stone.name.toLowerCase()} stone`}
        </p>
      </div>
      <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between">
        {stone.swatch ? (
          <span
            aria-hidden="true"
            className="m-3 size-3 rounded-full border border-background/70"
            style={{ backgroundColor: stone.swatch }}
          />
        ) : null}
        {product.available > 0 ? (
          <QuickAdd
            product={{
              id: product.id,
              slug: product.slug,
              name: product.name,
              images: product.images.slice(0, 1),
              variantLabel: product.variantLabel,
              variants: product.variants,
            }}
          />
        ) : null}
      </div>
    </article>
  );
}
