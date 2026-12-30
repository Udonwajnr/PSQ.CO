"use client";

import { useRef, useState } from "react";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/storefront/products/price";
import { QuantityStepper } from "@/components/storefront/products/quantity-stepper";
import { StockNote } from "@/components/storefront/products/stock-note";

export function ProductPurchase({ product }) {
  const inStock = product.variants.filter((option) => option.available > 0);
  const [variantId, setVariantId] = useState(inStock.length === 1 ? inStock[0].id : null);
  const [quantity, setQuantity] = useState(1);
  const [missing, setMissing] = useState(false);
  const options = useRef(null);
  const { add, pending, problem, clearProblem } = useAddToCart(product);
  const variant = product.variants.find((option) => option.id === variantId);
  const label = product.variantLabel?.toLowerCase();

  function onSubmit(event) {
    event.preventDefault();
    if (!variant) {
      setMissing(true);
      options.current.querySelector("input:not(:disabled)").focus();
      return;
    }
    add(variantId, quantity);
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {label ? (
        <fieldset ref={options} aria-describedby={missing ? "variant-problem" : undefined} className="py-5">
          <legend className="float-left mb-3 w-full type-heading text-base">{product.variantLabel}</legend>
          <div className="clear-both flex flex-wrap gap-2">
            {product.variants.map((option) => (
              <label key={option.id} className="relative">
                <input
                  type="radio"
                  name="variant"
                  value={option.name}
                  disabled={option.available < 1}
                  checked={variantId === option.id}
                  onChange={() => {
                    setVariantId(option.id);
                    setQuantity((chosen) => Math.min(chosen, option.available));
                    setMissing(false);
                    clearProblem();
                  }}
                  className="peer absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
                <span className="grid min-h-11 min-w-14 place-items-center border border-input px-4 transition-colors peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-hover:border-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ring peer-disabled:border-border peer-disabled:text-muted-foreground peer-disabled:line-through">
                  {option.name}
                  {option.available < 1 ? <span className="sr-only">, sold out</span> : null}
                </span>
              </label>
            ))}
          </div>
          {missing ? (
            <p id="variant-problem" role="alert" className="mt-3 text-sm text-destructive">
              Choose a {label} first.
            </p>
          ) : null}
        </fieldset>
      ) : null}
      <p aria-live="polite" className={label ? "pb-5" : "py-5"}>
        {variant && variant.price !== product.price ? (
          <span className="mr-4">
            <Price product={variant} />
          </span>
        ) : null}
        <StockNote available={variant?.available ?? product.available}>
          {variant?.name ? `, ${label} ${variant.name}` : null}
        </StockNote>
      </p>
      {inStock.length > 0 ? (
        <>
          <QuantityStepper
            label={product.name}
            value={quantity}
            max={variant?.available}
            onChange={setQuantity}
            bordered
          />
          <SubmitButton
            pending={pending}
            busy={<span className="uppercase">Adding…</span>}
            size="xl"
            className="w-full"
          >
            Add to cart
          </SubmitButton>
          <p role="alert" className="mt-3 text-sm text-destructive empty:hidden">
            {problem}
          </p>
        </>
      ) : (
        <Button type="button" size="xl" className="w-full" disabled>
          Sold out
        </Button>
      )}
    </form>
  );
}
