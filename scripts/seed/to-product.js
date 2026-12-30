/** Turns a short sample entry into what POST /api/products accepts. */
export function toSeedProduct({ category: _category, ...product }, categoryId) {
  const code = product.slug
    .split("-")
    .map((word) => word.slice(0, 4))
    .join("-");
  return {
    ...product,
    categoryId,
    status: "published",
    variants: product.variants.map((variant) => ({
      ...variant,
      sku: `${code}-${variant.attributes[0].value.split(" ")[0]}`.toUpperCase(),
    })),
  };
}
