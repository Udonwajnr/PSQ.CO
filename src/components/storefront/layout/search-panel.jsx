"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "cn";
import { getJson } from "@/lib/api";
import { listingHref } from "@/lib/listing";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { lineControl } from "@/components/storefront/line-control";
import { Price } from "@/components/storefront/products/price";
import { ProductImage } from "@/components/storefront/products/product-image";

const PREVIEW = 6;
const TYPING_PAUSE = 200;

export function SearchPanel({ categories, className }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={cn("lowercase", className)}>Search</SheetTrigger>
      <SheetContent
        side="top"
        showCloseButton={false}
        className="max-h-dvh gap-0 overflow-y-auto overscroll-contain page-gutter pb-10 text-base shadow-none duration-500 ease-settle data-[side=top]:border-0"
      >
        <div className="mx-auto w-full max-w-page">
          <div className="flex items-center justify-between py-1.5 md:py-5">
            <SheetTitle className="text-base font-normal lowercase">Search</SheetTitle>
            <SheetClose className="-mr-3 min-h-11 px-3 lowercase underline-offset-4 hover:underline">
              Close
            </SheetClose>
          </div>
          <SearchBody categories={categories} onNavigate={close} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Asks the server once typing pauses, and drops answers to words that have changed since. */
function useSearch(term) {
  const [answer, setAnswer] = useState({ term: "", items: [], total: 0, failed: false });

  useEffect(() => {
    if (term === "") return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ q: term, pageSize: PREVIEW });
        const { items, pagination } = await getJson(`/api/products?${query}`, { signal: controller.signal });
        setAnswer({ term, items, total: pagination.total, failed: false });
      } catch {
        if (!controller.signal.aborted) setAnswer({ term, items: [], total: 0, failed: true });
      }
    }, TYPING_PAUSE);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  return { ...answer, searching: answer.term !== term };
}

function message({ term, searching, failed, total }) {
  if (term === "") return null;
  if (searching) return "Searching…";
  if (failed) return "Search isn’t answering. Check your connection and try again.";
  if (total === 0) return `Nothing matches “${term}”. Try a stone, such as peridot, or open a category.`;
  return `${total} ${total === 1 ? "piece" : "pieces"}`;
}

function SearchBody({ categories, onNavigate }) {
  const [query, setQuery] = useState("");
  const term = query.trim();
  const { items, total, searching, failed } = useSearch(term);
  // While the next answer is on its way, the last one stays, so the panel does not jump.
  const results = term === "" ? [] : items;

  return (
    <>
      <form action="/shop">
        <label htmlFor="search" className="sr-only">
          Search for a piece, stone or material
        </label>
        <Input
          id="search"
          name="q"
          type="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          placeholder="turquoise"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={cn(
            lineControl,
            "h-auto py-2 type-title md:text-[clamp(2rem,1.5rem+2vw,3.5rem)] [&::-webkit-search-cancel-button]:appearance-none",
          )}
        />
      </form>
      <p role="status" className="mt-4 text-sm text-muted-foreground">
        {message({ term, searching, failed, total })}
      </p>
      {results.length > 0 ? (
        <>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-6">
            {results.map((product) => (
              <li key={product.id}>
                <Link href={`/products/${product.slug}`} onClick={onNavigate} className="group block">
                  <span className="relative block aspect-[4/5] bg-muted">
                    <ProductImage
                      image={product.images[0]}
                      alt=""
                      sizes="(min-width: 1024px) 16vw, (min-width: 768px) 25vw, 50vw"
                    />
                  </span>
                  <span className="mt-2 block leading-tight text-muted-foreground lowercase underline-offset-4 group-hover:underline">
                    {product.name}
                  </span>
                  <Price product={product} />
                </Link>
              </li>
            ))}
          </ul>
          {total > results.length ? (
            <Link
              href={listingHref("/shop", { q: term })}
              onClick={onNavigate}
              className="mt-6 inline-flex min-h-11 items-center lowercase underline underline-offset-4"
            >
              See all {total}
            </Link>
          ) : null}
        </>
      ) : (
        <ul className="mt-6 flex flex-wrap gap-x-8">
          {categories.map((category) => (
            <li key={category.slug}>
              <Link
                href={`/shop/${category.slug}`}
                onClick={onNavigate}
                className="inline-flex min-h-11 items-center lowercase underline-offset-4 hover:underline"
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
