"use client";

import { useSyncExternalStore, ViewTransition } from "react";
import { openedProduct, productPhoto } from "@/lib/transitions";

/** The frame around a card's photograph. It travels to the product page when that product is opened. */
export function ProductFrame({ slug, className, children }) {
  const opened = useSyncExternalStore(openedProduct.subscribe, openedProduct.read, () => null);
  return (
    <ViewTransition
      name={opened === slug ? `product-${slug}` : undefined}
      share={productPhoto}
      default="none"
    >
      <span className={className}>{children}</span>
    </ViewTransition>
  );
}
