import Link from "next/link";
import { isFiltered } from "@/lib/listing";
import { FilterBar } from "@/components/storefront/products/filter-bar";
import { Pagination } from "@/components/storefront/products/pagination";
import { ProductGrid } from "@/components/storefront/products/product-grid";

export function ProductResults({ path, listing, availableStones, items, pagination }) {
  const { total } = pagination;

  return (
    <FilterBar path={path} listing={listing} availableStones={availableStones}>
      <p role="status" className="sr-only">
        {total} {total === 1 ? "piece" : "pieces"} found
      </p>
      {items.length > 0 ? (
        <ProductGrid products={items} />
      ) : (
        <div className="py-20">
          <p className="type-heading">
            {isFiltered(listing) || total > 0 ? "Nothing matches" : "Nothing here yet"}
          </p>
          <p className="mt-3 max-w-[44ch]">
            {isFiltered(listing) || total > 0
              ? "Try fewer filters, a wider price range or another word."
              : "New pieces will appear here as soon as they are ready."}
          </p>
          <Link
            href={isFiltered(listing) || total > 0 ? path : "/shop"}
            className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Show every piece
          </Link>
        </div>
      )}
      <Pagination path={path} listing={listing} pagination={pagination} />
    </FilterBar>
  );
}
