import { connection } from "next/server";
import { ProductResults } from "@/components/storefront/products/product-results";
import { readListing, toProductQuery } from "@/lib/listing";
import { getStones } from "@/server/cache/catalogue";
import { listProducts } from "@/server/modules/catalogue";

/** Two rounds of the nine-place grid in product-grid.jsx. */
const PAGE_SIZE = 18;

/**
 * Reads the filters from the address and asks the database. Render inside Suspense: it waits for a real
 * visit, so stock is live and a prefetch never queries the database.
 */
export async function Listing({ path, scope = {}, searchParams }) {
  await connection();
  const listing = readListing(await searchParams);
  const [{ items, pagination }, availableStones] = await Promise.all([
    listProducts({ ...toProductQuery(listing), ...scope, pageSize: PAGE_SIZE }),
    getStones(scope),
  ]);
  return (
    <ProductResults
      path={path}
      listing={listing}
      availableStones={availableStones}
      items={items}
      pagination={pagination}
    />
  );
}
