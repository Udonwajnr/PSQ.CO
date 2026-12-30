import { sorts, stones } from "@/lib/catalogue";

/**
 * The shop's filters as they appear in its address, for example
 *   /shop?stone=green&stock=1&max=150000&sort=price-asc&page=2
 * `min` and `max` are whole naira, because people type them.
 */
const has = (list, value) => list.some(({ id }) => id === value);
const amount = (value) => /^\d{1,9}$/.test(value);
const valid = {
  q: (value) => value.trim() !== "" && value.length <= 100,
  stone: (value) => has(stones, value),
  tag: (value) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 140,
  sale: (value) => value === "1",
  stock: (value) => value === "1",
  min: amount,
  max: amount,
  sort: (value) => value !== "featured" && has(sorts, value),
  page: (value) => /^[1-9]\d{0,2}$/.test(value) && value !== "1",
};

/** Anyone can edit an address, so anything unknown or malformed is ignored. */
export function readListing(params) {
  const listing = {};
  for (const [name, isValid] of Object.entries(valid)) {
    const value = [params[name]].flat()[0];
    if (typeof value === "string" && isValid(value)) listing[name] = value;
  }
  return listing;
}

/** Changing a filter goes back to the first page, unless the change is the page itself. */
export function changeListing(listing, change) {
  return readListing({ ...listing, page: undefined, ...change });
}

export function listingHref(path, listing) {
  const query = new URLSearchParams(listing).toString();
  return query ? `${path}?${query}` : path;
}

const MINOR_UNITS = 100;

/** The same choices in the catalogue service's terms. */
export const toProductQuery = ({ q, stone, tag, sale, stock, min, max, sort, page }) => ({
  ...(q && { q }),
  ...(stone && { stone }),
  ...(tag && { tag }),
  ...(sale && { sale: true }),
  ...(stock && { availability: "in-stock" }),
  ...(min && { minPrice: Number(min) * MINOR_UNITS }),
  ...(max && { maxPrice: Number(max) * MINOR_UNITS }),
  ...(sort && { sort }),
  ...(page && { page: Number(page) }),
});

export const isFiltered = ({ page: _page, sort: _sort, ...filters }) => Object.keys(filters).length > 0;
