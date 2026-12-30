"use client";

import { cart, useCart } from "@/hooks/use-cart";

export function CartTrigger({ className }) {
  const {
    cart: { count },
  } = useCart();

  return (
    <button type="button" className={className} onClick={() => cart.setOpen(true)}>
      <span className="lowercase">Cart</span>
      <span aria-hidden="true" className="-mt-2 ml-0.5 text-xs text-muted-foreground">
        [{String(count).padStart(3, "0")}]
      </span>
      <span className="sr-only">
        , {count} {count === 1 ? "item" : "items"}
      </span>
    </button>
  );
}
