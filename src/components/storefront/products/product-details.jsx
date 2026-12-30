import { ArrowRightIcon } from "lucide-react";
import { deliveryMethods } from "@/config/delivery";
import { listRates } from "@/lib/delivery-rates";
import { formatPrice, getStone } from "@/lib/catalogue";
import { Price } from "@/components/storefront/products/price";
import { ProductPurchase } from "@/components/storefront/products/product-purchase";

const sizing = {
  rings:
    "Wrap a strip of paper around your finger, mark where it meets and measure it in millimetres. That number is your size. Between two sizes, take the larger.",
  necklaces: "Lay a piece of string where you want the necklace to sit, then measure the string.",
  bracelets: "Measure your wrist just below the bone and add about 2 cm so it can move.",
  earrings: "Oxidised silver is darkened on purpose and brightens slowly where it is touched.",
};

export function ProductDetails({ product }) {
  const stone = getStone(product.stone);
  const guide = sizing[product.category?.slug];

  return (
    <div>
      <h1 data-arrive="title" className="type-title text-balance lg:text-[clamp(2rem,1rem+1.8vw,2.75rem)]">
        {product.name}
      </h1>
      <p data-arrive="" className="mt-4 flex items-baseline justify-between text-xl">
        <Price product={product} />
        <span className="flex items-center gap-2 text-sm text-muted-foreground lowercase">
          {stone.swatch ? (
            <span
              aria-hidden="true"
              className="size-3 rounded-full border border-input"
              style={{ backgroundColor: stone.swatch }}
            />
          ) : null}
          {stone.id === "none" ? stone.name : `${stone.name} stone`}
        </span>
      </p>
      <div
        data-arrive=""
        className="mt-5 grid border-y border-foreground sm:grid-cols-2 sm:divide-x sm:divide-foreground"
      >
        <div className="py-4 sm:pr-4">
          <h2 className="type-heading text-base">About</h2>
          <p className="mt-3 text-justify type-note text-muted-foreground">{product.shortDescription}</p>
        </div>
        <div className="py-4 max-sm:border-t max-sm:border-foreground sm:pl-4">
          <h2 className="type-heading text-base">Materials</h2>
          <p className="mt-3 text-justify type-note text-muted-foreground">
            {product.materials || "Ask us about this piece."}
          </p>
        </div>
      </div>
      {product.description ? <Disclosure title="Details">{product.description}</Disclosure> : null}
      {guide ? (
        <Disclosure title={product.category.slug === "earrings" ? "About the finish" : "How to choose size"}>
          {guide}
        </Disclosure>
      ) : null}
      {/* The fees in config/delivery.js are SAMPLES until the client confirms them. */}
      <Disclosure title="Shipping information">
        {listRates().map(({ key, name, zone, fee, freeFrom, estimate }) => (
          <span key={key} className="block">
            {name}, {zone}: {formatPrice(fee)}
            {freeFrom === null ? "" : `, free from ${formatPrice(freeFrom)}`}. Usually {estimate}.
          </span>
        ))}
        {deliveryMethods.some(({ sample }) => sample)
          ? "These are samples. The store’s real delivery terms haven’t been set yet."
          : null}
      </Disclosure>
      <div data-arrive="">
        <ProductPurchase product={product} />
      </div>
    </div>
  );
}

function Disclosure({ title, children }) {
  return (
    <details data-arrive="" className="group/info border-b border-foreground">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between type-heading text-base [&::-webkit-details-marker]:hidden">
        {title}
        <ArrowRightIcon
          aria-hidden="true"
          strokeWidth={1.25}
          className="size-5 transition-[rotate] duration-300 ease-settle group-open/info:rotate-90"
        />
      </summary>
      <p className="max-w-prose pb-5 text-muted-foreground">{children}</p>
    </details>
  );
}
