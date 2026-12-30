import { MAX_QUANTITY } from "@/lib/cart";
import { priceOf, variantName } from "./product.rules";
import { ancestors } from "./category.tree";

const toImage = ({ url, alt, pale }) => ({ url, alt, pale });

/** The main image first, then by position. */
const orderImages = (images) => images.toSorted((a, b) => b.isMain - a.isMain || a.position - b.position);

/**
 * What a customer may see. `available` is how many they can put in a cart, so it
 * stops at the cart limit and never reveals the full stock count.
 */
export function toPublicProduct(product, category) {
  const variants = product.variants
    .filter((variant) => variant.active)
    .map((variant) => ({
      id: variant.id,
      name: variantName(variant),
      ...priceOf(product, variant),
      available: Math.min(variant.stockQuantity - variant.reserved, MAX_QUANTITY),
    }));
  const cheapest = variants.toSorted((a, b) => a.price - b.price)[0] ?? priceOf(product, {});

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    shortDescription: product.shortDescription,
    brand: product.brand,
    category: category ? { slug: category.slug, name: category.name } : null,
    collection: product.collectionSlug,
    stone: product.stone,
    tags: product.tags,
    featured: product.featured,
    price: cheapest.price,
    compareAt: cheapest.compareAt,
    priceVaries: variants.some((variant) => variant.price !== cheapest.price),
    currency: product.currency,
    images: orderImages(product.images).map(toImage),
    /** What the variants differ by, such as "Size". Null when there is nothing to choose. */
    variantLabel: product.variants[0].attributes.map(({ name }) => name).join(" / ") || null,
    variants,
    available: Math.min(
      variants.reduce((total, variant) => total + variant.available, 0),
      MAX_QUANTITY,
    ),
  };
}

export const toPublicProductDetail = (product, category) => ({
  ...toPublicProduct(product, category),
  description: product.description,
  materials: product.materials,
  weightGrams: product.weightGrams,
  dimensionsMm: product.dimensionsMm,
  seoTitle: product.seoTitle,
  seoDescription: product.seoDescription,
});

/** Everything, for staff only. `version` goes back with an update to catch clashes. */
export const toAdminProduct = (product) => ({
  id: product.id,
  version: product.version,
  name: product.name,
  slug: product.slug,
  shortDescription: product.shortDescription,
  description: product.description,
  sku: product.sku,
  brand: product.brand,
  categoryId: product.categoryId,
  collection: product.collectionSlug,
  tags: product.tags,
  stone: product.stone,
  materials: product.materials,
  status: product.status,
  featured: product.featured,
  price: product.price,
  salePrice: product.salePrice,
  currency: product.currency,
  costPrice: product.costPrice,
  images: orderImages(product.images).map(({ productId: _productId, ...image }) => image),
  variants: product.variants.map(({ productId: _productId, position: _position, ...variant }) => variant),
  stockQuantity: product.variants.reduce((total, variant) => total + variant.stockQuantity, 0),
  weightGrams: product.weightGrams,
  dimensionsMm: product.dimensionsMm,
  seoTitle: product.seoTitle,
  seoDescription: product.seoDescription,
  createdAt: product.createdAt,
  updatedAt: product.updatedAt,
});

const nodeId = (node) => (node ? { slug: node.category.slug, name: node.category.name } : null);

export function toPublicCategory(node, count) {
  const { category } = node;
  return {
    id: node.id,
    slug: category.slug,
    name: category.name,
    description: category.description,
    image: category.image ? { url: category.image.url, alt: category.image.alt } : null,
    parent: nodeId(node.parent),
    trail: ancestors(node).map(nodeId),
    count,
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
  };
}

export const toAdminCategory = (category) => ({
  id: category.id,
  name: category.name,
  slug: category.slug,
  description: category.description,
  image: category.image,
  parentId: category.parentId,
  active: category.active,
  displayOrder: category.displayOrder,
  seoTitle: category.seoTitle,
  seoDescription: category.seoDescription,
  createdAt: category.createdAt,
  updatedAt: category.updatedAt,
});
