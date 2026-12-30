import { formatPrice } from "@/lib/catalogue";

/** Takes a product, or one of its variants. */
export function Price({ product }) {
  return (
    <span className="font-semibold whitespace-nowrap">
      {product.priceVaries ? <span className="font-normal lowercase">From </span> : null}
      {product.compareAt ? (
        <>
          <span className="sr-only">Was </span>
          <s className="mr-2 font-normal opacity-70">{formatPrice(product.compareAt)}</s>
          <span className="sr-only">now </span>
        </>
      ) : null}
      {formatPrice(product.price)}
    </span>
  );
}
