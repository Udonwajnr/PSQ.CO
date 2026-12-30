"use client";

import { useRef, useState } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { Spinner } from "@/components/ui/spinner";

/** A corner button that opens the sizes on the card itself. Always visible on touch screens. */
export function QuickAdd({ product }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const { add, pending, problem, clearProblem } = useAddToCart(product);
  const Icon = open ? XIcon : PlusIcon;
  const [only] = product.variantLabel ? [] : product.variants;

  function dismiss() {
    setOpen(false);
    trigger.current.focus();
  }

  return (
    <div
      ref={root}
      className="ml-auto"
      onBlur={(event) => {
        // Safari does not focus buttons on click, so a missing target is not a real exit.
        if (event.relatedTarget && !root.current.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) dismiss();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={only ? undefined : open}
        aria-label={
          pending ? `Adding ${product.name}` : `${open ? "Close options for" : "Quick add"} ${product.name}`
        }
        aria-disabled={pending || undefined}
        onClick={() => {
          clearProblem();
          if (pending) return;
          if (only) add(only.id, 1);
          else setOpen(!open);
        }}
        data-busy={pending || undefined}
        className="relative z-10 grid size-11 place-items-center bg-background text-foreground transition-opacity duration-300 focus-visible:-outline-offset-2 aria-expanded:opacity-100 data-busy:opacity-100! [@media(hover:hover)]:not-focus-visible:not-aria-expanded:opacity-0 [@media(hover:hover)]:group-hover/card:opacity-100!"
      >
        {pending ? (
          <Spinner aria-hidden="true" role="presentation" />
        ) : (
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.25} />
        )}
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-0 animate-in border border-foreground bg-background p-3 text-foreground duration-200 fade-in">
          <p className="pr-10 text-sm text-muted-foreground lowercase">Choose {product.variantLabel}</p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {product.variants.map((variant) => (
              <li key={variant.id}>
                <button
                  type="button"
                  disabled={variant.available < 1}
                  onClick={() => {
                    setOpen(false);
                    add(variant.id, 1);
                  }}
                  className="min-h-11 min-w-11 border border-foreground px-2.5 text-sm transition-colors hover:bg-foreground hover:text-background disabled:border-border disabled:text-muted-foreground disabled:line-through disabled:hover:bg-transparent"
                >
                  {variant.name}
                  {variant.available < 1 ? <span className="sr-only">, sold out</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {problem ? (
        <p
          role="alert"
          className="absolute inset-x-0 top-0 border border-foreground bg-background p-3 pr-12 text-sm text-destructive"
        >
          {problem}
        </p>
      ) : null}
    </div>
  );
}
