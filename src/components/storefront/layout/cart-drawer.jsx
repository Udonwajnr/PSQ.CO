"use client";

import Link from "next/link";
import { cart, useCart } from "@/hooks/use-cart";
import { formatCount, formatPrice, LOW_STOCK } from "@/lib/catalogue";
import { LinkButton } from "@/components/shared/link-button";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ProductImage } from "@/components/storefront/products/product-image";
import { QuantityStepper } from "@/components/storefront/products/quantity-stepper";
import { StockNote } from "@/components/storefront/products/stock-note";

const close = () => cart.setOpen(false);

export function CartDrawer() {
  const { cart: contents, open, status, busyLine, problem } = useCart();

  return (
    <Sheet open={open} onOpenChange={cart.setOpen}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="gap-0 overscroll-contain px-4 text-base shadow-none duration-500 ease-settle data-[side=right]:w-full data-[side=right]:border-0 data-[side=right]:data-ending-style:translate-x-full data-[side=right]:data-starting-style:translate-x-full sm:px-7 data-[side=right]:sm:max-w-md"
      >
        <div className="flex items-start justify-between border-b pt-5 pb-4">
          <SheetTitle className="text-4xl leading-none font-semibold tracking-tighter uppercase">
            Cart
            <span className="ml-2 align-super text-xs font-normal tracking-normal text-muted-foreground">
              {formatCount(contents.count)}
            </span>
          </SheetTitle>
          <SheetClose className="-mr-3 min-h-11 px-3 lowercase underline-offset-4 hover:underline">
            Close
          </SheetClose>
        </div>
        <SheetDescription className="sr-only">Pieces you have added.</SheetDescription>
        {contents.lines.length > 0 ? (
          <CartContents
            contents={contents}
            busyLine={busyLine}
            problem={problem}
            stale={status === "error"}
          />
        ) : status === "ready" ? (
          <EmptyCart />
        ) : status === "error" ? (
          <CartFailure />
        ) : (
          <CartLoading />
        )}
      </SheetContent>
    </Sheet>
  );
}

function EmptyCart() {
  return (
    <div className="flex flex-1 flex-col items-start justify-between py-6">
      <p className="type-note">Nothing in here yet.</p>
      <LinkButton size="xl" className="w-full" href="/shop" onClick={close}>
        Shop all pieces
      </LinkButton>
    </div>
  );
}

function CartFailure() {
  return (
    <div role="alert" className="flex flex-1 flex-col items-start gap-4 py-6">
      <p>Your cart couldn’t be loaded. Nothing in it is lost.</p>
      <Button size="xl" onClick={cart.refresh}>
        Try again
      </Button>
    </div>
  );
}

function CartLoading() {
  return (
    <div role="status" className="flex-1">
      <span className="sr-only">Loading your cart…</span>
      {[0, 1].map((row) => (
        <div key={row} className="flex animate-pulse gap-4 border-b py-4 motion-reduce:animate-none">
          <div className="h-32 w-28 bg-muted" />
          <div className="flex flex-1 flex-col gap-3 pt-1">
            <div className="h-4 w-2/3 bg-muted" />
            <div className="h-4 w-1/3 bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function CartContents({ contents: { lines, subtotal, ready }, busyLine, problem, stale }) {
  return (
    <>
      <ul className="-mx-1 flex-1 overflow-y-auto px-1">
        {lines.map((line) => (
          <CartLine
            key={line.id}
            line={line}
            busy={busyLine === line.id}
            problem={problem?.line === line.id ? problem.message : null}
          />
        ))}
      </ul>
      <div className="border-t pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="flex items-baseline justify-between">
          <span className="lowercase">Subtotal</span>
          <strong className="text-xl font-semibold" aria-live="polite">
            {formatPrice(subtotal)}
          </strong>
        </p>
        <p role="status" className="mt-1 text-sm text-muted-foreground">
          {stale
            ? "Prices couldn’t be checked just now."
            : ready
              ? "Delivery is worked out at checkout."
              : "Sort out the marked pieces to check out."}
        </p>
        {ready ? (
          <LinkButton size="xl" className="mt-4 w-full" href="/checkout" onClick={close}>
            Proceed to checkout
          </LinkButton>
        ) : (
          <Button size="xl" className="mt-4 w-full" disabled>
            Proceed to checkout
          </Button>
        )}
        <button
          type="button"
          onClick={close}
          className="mt-2 min-h-11 w-full text-center lowercase underline-offset-4 hover:underline"
        >
          Continue shopping
        </button>
      </div>
    </>
  );
}

const PROBLEMS = {
  unavailable: () => "This piece is no longer sold.",
  "sold-out": () => "This piece has sold out.",
  "too-many": ({ available }) => `Only ${available} left.`,
};

function CartLine({ line, busy, problem }) {
  const { slug, name, image, available } = line;
  const wrong = problem ?? PROBLEMS[line.problem]?.(line);
  return (
    <li
      aria-busy={busy || undefined}
      className="flex gap-4 border-b py-4 transition-opacity duration-200 aria-busy:opacity-50"
    >
      {slug ? (
        <Link href={`/products/${slug}`} onClick={close} tabIndex={-1} aria-hidden="true">
          <span className="relative block h-32 w-28 bg-muted">
            <ProductImage image={image} alt="" sizes="112px" />
          </span>
        </Link>
      ) : (
        <span aria-hidden="true" className="block h-32 w-28 bg-muted" />
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex justify-between gap-4">
            {slug ? (
              <Link
                href={`/products/${slug}`}
                onClick={close}
                className="text-muted-foreground lowercase underline-offset-4 hover:underline"
              >
                {name}
              </Link>
            ) : (
              <span className="text-muted-foreground lowercase">{name}</span>
            )}
            {line.problem ? null : <strong className="font-semibold">{formatPrice(line.lineTotal)}</strong>}
          </div>
          {line.variantLabel ? (
            <p className="text-sm text-muted-foreground">
              {line.variantLabel} {line.variantName}
            </p>
          ) : null}
          {line.price !== undefined && line.quantity > 1 ? (
            <p className="text-sm text-muted-foreground">{formatPrice(line.price)} each</p>
          ) : null}
          {line.priceWas ? (
            <p className="text-sm">
              The price changed from <s>{formatPrice(line.priceWas)}</s> to {formatPrice(line.price)}.
            </p>
          ) : null}
          <p role="status" className="text-sm text-destructive">
            {wrong}
          </p>
          {!wrong && available <= LOW_STOCK ? <StockNote available={available} className="text-sm" /> : null}
        </div>
        <div className="flex items-center justify-between">
          {available > 0 ? (
            <QuantityStepper
              label={name}
              value={line.quantity}
              max={available}
              onChange={(quantity) => cart.setQuantity(line, Math.min(quantity, available))}
              className="-ml-3"
            />
          ) : (
            <span />
          )}
          <button
            type="button"
            className="min-h-11 text-sm lowercase underline underline-offset-4"
            onClick={() => cart.remove(line)}
          >
            Remove<span className="sr-only"> {name}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
