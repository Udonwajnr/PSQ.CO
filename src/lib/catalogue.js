import { siteConfig } from "@/config/site";
import { formatMoney } from "@/lib/money";

/** Facts about the catalogue that both the browser and the server need. No products live here. */
export const stones = [
  { id: "pink", name: "Pink", swatch: "#d9739f" },
  { id: "green", name: "Green", swatch: "#6f9a24" },
  { id: "blue", name: "Blue", swatch: "#4fa9b5" },
  { id: "black", name: "Black", swatch: "#090909" },
  { id: "clear", name: "Clear", swatch: "#e9edf0" },
  { id: "none", name: "No stone", swatch: null },
];

export const sorts = [
  { id: "featured", name: "Featured" },
  { id: "newest", name: "Newest" },
  { id: "oldest", name: "Oldest" },
  { id: "price-asc", name: "Price, low to high" },
  { id: "price-desc", name: "Price, high to low" },
  { id: "name", name: "Name" },
];

/** At or below this many left, customers see the number. */
export const LOW_STOCK = 5;

export function stockStatus(available) {
  if (available <= 0) return { id: "sold-out", label: "Sold out" };
  if (available <= LOW_STOCK) return { id: "low", label: `Only ${available} left` };
  return { id: "in-stock", label: "In stock" };
}

export const getStone = (id) => stones.find((stone) => stone.id === id) ?? stones.at(-1);
export const formatPrice = (amount) => formatMoney(amount, siteConfig);
export const formatCount = (count) => `[${String(count).padStart(3, "0")}]`;
