import { ProductCard } from "@/components/storefront/products/product-card";
import { SectionTitle } from "@/components/storefront/section-title";
import { TextLink } from "@/components/storefront/text-link";

/** One large portrait against three small pieces and a short text, as in the reference homepage. */
export function PopularProducts({ products }) {
  if (products.length === 0) return null;
  // The large place needs a photograph that fills it, not a piece on a white background.
  const lead = products.find(({ images: [image] }) => image && !image.pale) ?? products[0];
  const rest = products.filter((product) => product !== lead).slice(0, 3);

  return (
    <section aria-labelledby="popular-title" className="page-gutter pt-28 md:pt-40">
      <div className="mx-auto max-w-page">
        <SectionTitle id="popular-title" lead="Popular">
          products
        </SectionTitle>
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-12 md:grid-cols-4 md:gap-x-6">
          <li className="col-span-2 md:row-span-2">
            <ProductCard
              product={lead}
              wipe
              fill
              sizes="(min-width: 1680px) 790px, (min-width: 768px) 48vw, 100vw"
            />
          </li>
          {rest.map((product) => (
            <li key={product.slug}>
              <ProductCard product={product} wipe sizes="(min-width: 768px) 24vw, 50vw" />
            </li>
          ))}
          <li className="flex flex-col gap-4">
            {/* PLACEHOLDER COPY */}
            <p className="mt-auto text-justify type-note">
              Uneven edges, <span className="text-muted-foreground">visible hammer marks,</span> stones a
              little off centre. <span className="text-muted-foreground">We leave them in.</span>
            </p>
            <TextLink href="/shop" className="self-end">
              Shop all
            </TextLink>
          </li>
        </ul>
      </div>
    </section>
  );
}
