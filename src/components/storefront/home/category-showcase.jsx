import { CategoryIndex } from "@/components/storefront/home/category-index";

export function CategoryShowcase({ categories }) {
  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="categories-title" className="page-gutter pt-28 md:pt-40">
      <div className="mx-auto max-w-page">
        <h2 id="categories-title" className="sr-only">
          Shop by category
        </h2>
        <CategoryIndex categories={categories} />
      </div>
    </section>
  );
}
