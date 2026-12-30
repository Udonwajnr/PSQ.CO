import { notFound } from "next/navigation";
import { CataloguePage } from "@/components/storefront/products/catalogue-page";
import { getCategories } from "@/server/cache/catalogue";
import { Listing } from "../../_components/listing";

// The frame is built ahead and the products stream into it. The response has
// begun by the time an unknown address is noticed, so that page is a "not
// found" screen marked noindex, with status 200. See docs/ARCHITECTURE.md.
export const instant = false;

export async function generateStaticParams() {
  const slugs = (await getCategories()).map(({ slug }) => slug);
  // Next.js needs at least one page to check. With no categories, that one is "not found".
  return (slugs.length > 0 ? slugs : ["no-categories-yet"]).map((category) => ({ category }));
}

const find = async (params) => {
  const { category: slug } = await params;
  const categories = await getCategories();
  return { categories, category: categories.find((candidate) => candidate.slug === slug) };
};

export async function generateMetadata({ params }) {
  const { category } = await find(params);
  if (!category) return {};
  return {
    title: category.seoTitle ?? category.name,
    description: category.seoDescription ?? category.description,
    alternates: { canonical: `/shop/${category.slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }) {
  const { categories, category } = await find(params);
  if (!category) notFound();

  return (
    <CataloguePage
      title={category.name}
      intro={category.description}
      count={category.count}
      categories={categories}
      current={category.slug}
    >
      <Listing
        path={`/shop/${category.slug}`}
        scope={{ category: category.slug }}
        searchParams={searchParams}
      />
    </CataloguePage>
  );
}
