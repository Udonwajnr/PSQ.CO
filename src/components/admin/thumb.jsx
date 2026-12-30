import { ProductImage } from "@/components/storefront/products/product-image";

export function Thumb({ url }) {
  return (
    <span className="relative block size-11 shrink-0 overflow-hidden rounded-md bg-muted">
      {url ? <ProductImage image={{ url }} alt="" sizes="44px" /> : null}
    </span>
  );
}
