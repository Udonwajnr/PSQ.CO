import { siteConfig } from "@/config/site";
import { validationError } from "@/server/errors/app-error";
import { toWords } from "./text";

/**
 * What a variant costs. A variant with its own regular price does not inherit
 * the product's sale price, which was set against a different amount.
 */
export function priceOf(product, variant) {
  const regular = variant.price ?? product.price;
  const sale = variant.salePrice ?? (variant.price == null ? (product.salePrice ?? null) : null);
  return sale === null ? { price: regular, compareAt: null } : { price: sale, compareAt: regular };
}

export const variantName = (variant) => variant.attributes.map(({ value }) => value).join(" / ");

/** The product's own SKU and its variants'. */
export const skusOf = (product) => [product.sku, ...product.variants.map(({ sku }) => sku)].filter(Boolean);

/** Rules that span several fields, then the stored values that filters, sorting and search rely on. */
export function deriveFields(product) {
  const problems = [];
  const refuse = (field, message) => problems.push({ field, message });

  if (product.salePrice != null && product.salePrice >= product.price) {
    refuse("salePrice", "The sale price must be lower than the regular price.");
  }
  const skus = skusOf(product);
  if (new Set(skus).size !== skus.length) refuse("variants", "Two SKUs on this product are the same.");
  const names = product.variants.map(variantName);
  if (new Set(names).size !== names.length) refuse("variants", "Two variants have the same attributes.");
  product.variants.forEach((variant, index) => {
    const { price, compareAt } = priceOf(product, variant);
    if (variant.salePrice != null && price >= compareAt) {
      refuse(`variants.${index}.salePrice`, "The sale price must be lower than the regular price.");
    }
  });
  if (problems.length > 0) throw validationError(undefined, { details: problems });

  const active = product.variants.filter((variant) => variant.active);
  const prices = (active.length > 0 ? active : product.variants).map((variant) => priceOf(product, variant));
  const searchable = [
    product.name,
    product.shortDescription,
    product.description,
    product.materials,
    product.brand === siteConfig.name ? "" : product.brand,
    product.stone === "none" ? "" : product.stone,
    ...product.tags,
    ...skus,
  ];
  return {
    lowestPrice: Math.min(...prices.map(({ price }) => price)),
    onSale: prices.some(({ compareAt }) => compareAt !== null),
    nameKey: toWords(product.name).join(" "),
    /** Each word after a space, so searching for " rin" finds words that begin with "rin". */
    searchText: ["", ...new Set(searchable.flatMap(toWords))].join(" "),
  };
}
