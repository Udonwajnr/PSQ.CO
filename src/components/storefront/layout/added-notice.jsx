"use client";

import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import { cart, useCart } from "@/hooks/use-cart";
import { ProductImage } from "@/components/storefront/products/product-image";

const VISIBLE_FOR = 5000;

/** "Added to cart", in the corner under the header. It leaves by itself, but waits while it is in use. */
export function AddedNotice() {
  const { added } = useCart();

  return (
    // Always in the page, because screen readers only announce changes inside a region they know.
    <div role="status" className="fixed inset-x-4 top-16 z-50 md:top-20 md:right-9 md:left-auto md:w-96">
      {added ? <Notice key={added.id} added={added} /> : null}
    </div>
  );
}

function Notice({ added: { product, variant, count } }) {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(cart.dismissAdded, VISIBLE_FOR);
    return () => clearTimeout(timer);
  }, [held]);

  return (
    <div
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") cart.dismissAdded();
      }}
      className="flex animate-in gap-4 border border-foreground bg-background p-3 text-foreground duration-300 ease-settle fade-in slide-in-from-top-3"
    >
      <span className="relative block h-24 w-20 shrink-0 bg-muted">
        <ProductImage image={product.images[0]} alt="" sizes="80px" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="pr-9">
          <p className="font-semibold">
            {count > 0 ? (count > 1 ? `${count} added to cart` : "Added to cart") : "Already in your cart"}
          </p>
          <p className="text-sm text-muted-foreground lowercase">
            {[product.name, variant?.name].filter(Boolean).join(", ")}
          </p>
          {count === 0 ? <p className="text-sm">You have the most we can sell you.</p> : null}
        </div>
        <button
          type="button"
          onClick={() => cart.setOpen(true)}
          className="-mb-2 inline-flex min-h-11 items-center self-start lowercase underline underline-offset-4"
        >
          View cart
        </button>
      </div>
      <button
        type="button"
        aria-label="Close message"
        onClick={cart.dismissAdded}
        className="absolute top-0 right-0 grid size-11 place-items-center"
      >
        <XIcon aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
