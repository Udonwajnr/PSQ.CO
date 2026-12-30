import { ProductImage } from "@/components/storefront/products/product-image";
import { formatPrice } from "@/lib/catalogue";

/** One piece in a summary or an order. `children` go under its name. */
export function OrderLine({ image, name, variantName, quantity, total, children }) {
  return (
    <li className="flex gap-4 border-b py-4">
      <span className="relative block h-24 w-20 shrink-0 bg-muted">
        <ProductImage image={image} alt="" sizes="80px" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-4">
          <p className="lowercase">{name}</p>
          <p className="whitespace-nowrap">{formatPrice(total)}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {[variantName, `Quantity ${quantity}`].filter(Boolean).join(", ")}
        </p>
        {children}
      </div>
    </li>
  );
}

/** `fee` is null while the delivery method is not chosen. */
export function OrderTotals({ subtotal, fee, total, deliveryName }) {
  return (
    <dl className="space-y-2 py-4">
      <div className="flex justify-between gap-4">
        <dt>Subtotal</dt>
        <dd>{formatPrice(subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>{deliveryName ?? "Delivery"}</dt>
        <dd className={fee === null ? "text-muted-foreground" : undefined}>
          {fee === null ? "Choose a method" : formatPrice(fee)}
        </dd>
      </div>
      <div className="flex items-baseline justify-between gap-4 border-t border-foreground pt-3 text-xl font-semibold">
        <dt>Total</dt>
        <dd aria-live="polite">{formatPrice(total)}</dd>
      </div>
    </dl>
  );
}
