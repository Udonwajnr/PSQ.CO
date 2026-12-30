import { ProductCard } from "@/components/storefront/products/product-card";

/**
 * The catalogue rhythm from the references: nine places across three rows of a
 * six-column grid, then it repeats. Empty columns are part of the design.
 * Below `lg` the same places flow into four columns, then two.
 */
const BIG = "col-span-2";
const places = [
  { cell: "col-span-2 lg:col-span-3 lg:col-start-1", note: "beside" },
  { cell: `${BIG} lg:col-start-4`, big: true },
  { cell: "lg:col-start-6" },
  { cell: `${BIG} lg:col-start-1`, big: true },
  { cell: "lg:col-start-3", note: "below" },
  { cell: "lg:col-start-6" },
  { cell: "lg:col-start-3", note: "below" },
  { cell: "lg:col-start-4" },
  { cell: `${BIG} lg:col-start-5`, big: true },
];

const bigSizes = "(min-width: 1680px) 520px, (min-width: 1024px) 32vw, (min-width: 768px) 48vw, 100vw";
const smallSizes = "(min-width: 1680px) 250px, (min-width: 1024px) 16vw, (min-width: 768px) 24vw, 50vw";

export function ProductGrid({ products }) {
  return (
    <ul className="grid grid-flow-dense grid-cols-2 gap-4 md:grid-cols-4 lg:grid-flow-row lg:grid-cols-6 lg:gap-6">
      {products.map((product, index) => {
        const place = places[index % places.length];
        const card = (
          <ProductCard
            product={product}
            overlay
            eager={index < 3}
            sizes={place.big ? bigSizes : smallSizes}
            className="h-auto"
          />
        );
        return (
          <li key={product.slug} className={place.cell}>
            {place.note === "beside" ? (
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-6">
                {card}
                <p className="text-justify type-note lg:col-span-2 lg:max-w-[34ch]">
                  {product.shortDescription}
                </p>
              </div>
            ) : (
              <>
                {card}
                {place.note === "below" ? (
                  <p className="mt-3 text-justify type-note max-lg:hidden">{product.shortDescription}</p>
                ) : null}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
