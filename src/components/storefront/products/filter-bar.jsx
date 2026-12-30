"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { sorts, stones } from "@/lib/catalogue";
import { changeListing, isFiltered, listingHref } from "@/lib/listing";

const option =
  "inline-flex min-h-11 items-center gap-2 text-muted-foreground lowercase decoration-1 underline-offset-4 hover:text-foreground aria-[current]:text-foreground aria-[current]:underline";
const amountField =
  "h-11 w-28 border-b border-input bg-transparent tabular-nums placeholder:text-muted-foreground";

/**
 * Filters and sort order live in the address, and the server does the work.
 * Every control is a real link or form, so it works before the page's script
 * has loaded. Choices show at once: `useOptimistic` keeps quick successive
 * clicks from undoing each other while the server answers.
 */
export function FilterBar({ path, listing: current, availableStones, children }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [listing, setListing] = useOptimistic(current);
  const [expanded, setExpanded] = useState(false); // Phones only: larger screens show everything.
  const present = stones.filter((stone) => availableStones.includes(stone.id));

  function go(change) {
    const next = changeListing(listing, change);
    startTransition(() => {
      setListing(next);
      router.replace(listingHref(path, next), { scroll: false });
    });
  }

  function choice(name, value, content) {
    const selected = (listing[name] ?? null) === value;
    // Pressing a switch that is on turns it off; the stones have "All" for that.
    const change = { [name]: selected && name !== "stone" ? undefined : (value ?? undefined) };
    return (
      <Link
        href={listingHref(path, changeListing(listing, change))}
        prefetch={false}
        replace
        scroll={false}
        aria-current={selected ? "true" : undefined}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          go(change);
        }}
        className={option}
      >
        {content}
      </Link>
    );
  }

  return (
    <>
      <div className="border-y py-2">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-2">
          <ul aria-label="Filter by stone" className="flex flex-wrap items-center gap-x-5">
            <li>{choice("stone", null, "All")}</li>
            {present.map((stone) => (
              <li key={stone.id}>
                {choice(
                  "stone",
                  stone.id,
                  <>
                    {stone.swatch ? (
                      <span
                        aria-hidden="true"
                        className="size-3 rounded-full border border-input"
                        style={{ backgroundColor: stone.swatch }}
                      />
                    ) : null}
                    {stone.name}
                  </>,
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="min-h-11 lowercase underline underline-offset-4 md:hidden"
          >
            {expanded ? "Fewer options" : "Price, stock and sorting"}
          </button>
          <ul
            aria-label="More filters"
            className={cn("flex flex-wrap items-center gap-x-5 max-md:w-full", !expanded && "max-md:hidden")}
          >
            <li>{choice("stock", "1", "In stock")}</li>
            <li>{choice("sale", "1", "On sale")}</li>
          </ul>
        </div>
        <form
          key={`${current.min}/${current.max}/${current.sort}`}
          action={path}
          onSubmit={(event) => {
            event.preventDefault();
            const { min, max } = Object.fromEntries(new FormData(event.currentTarget));
            go({ min, max });
          }}
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-10 gap-y-2",
            !expanded && "max-md:hidden",
          )}
        >
          {["q", "stone", "tag", "stock", "sale"].map((name) =>
            listing[name] ? <input key={name} type="hidden" name={name} value={listing[name]} /> : null,
          )}
          <fieldset className="flex flex-wrap items-center gap-x-3">
            <legend className="sr-only">Price in naira</legend>
            <label className="flex items-center gap-2">
              <span className="text-muted-foreground lowercase">Price from ₦</span>
              <input
                name="min"
                inputMode="numeric"
                pattern="[0-9]{1,9}"
                title="Whole naira, digits only"
                placeholder="0"
                defaultValue={current.min}
                className={cn(amountField, "w-24")}
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-muted-foreground lowercase">to ₦</span>
              <input
                name="max"
                inputMode="numeric"
                pattern="[0-9]{1,9}"
                title="Whole naira, digits only"
                placeholder="any"
                defaultValue={current.max}
                className={cn(amountField, "w-24")}
              />
            </label>
            <button type="submit" className="min-h-11 px-2 lowercase underline underline-offset-4">
              Apply
            </button>
          </fieldset>
          <label className="inline-flex min-h-11 items-center gap-3">
            <span className="text-muted-foreground lowercase">Sort by</span>
            <select
              name="sort"
              value={listing.sort ?? "featured"}
              onChange={(event) => go({ sort: event.target.value })}
              className="min-h-11 bg-transparent lowercase underline-offset-4 hover:underline"
            >
              {sorts.map((sort) => (
                <option key={sort.id} value={sort.id}>
                  {sort.name}
                </option>
              ))}
            </select>
          </label>
        </form>
        {listing.q || isFiltered(listing) ? (
          <p className="flex flex-wrap items-center gap-x-5">
            {listing.q ? <span>Results for “{listing.q}”</span> : null}
            {listing.tag ? (
              <span className="lowercase">Tagged {listing.tag.replaceAll("-", " ")}</span>
            ) : null}
            <Link
              href={path}
              replace
              scroll={false}
              className="inline-flex min-h-11 items-center lowercase underline underline-offset-4"
            >
              Clear filters
            </Link>
          </p>
        ) : null}
      </div>
      <div
        aria-busy={pending}
        className={cn("mt-8 transition-opacity duration-300 md:mt-12", pending && "opacity-40")}
      >
        {children}
      </div>
    </>
  );
}
