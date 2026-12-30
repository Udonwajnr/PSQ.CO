import { notFound } from "next/navigation";
import { CataloguePage } from "@/components/storefront/products/catalogue-page";
import { collections } from "@/config/collections";
import { getCategories, getCollectionCounts } from "@/server/cache/catalogue";
import { Listing } from "../../_components/listing";

// The frame is built ahead and the products stream into it. The response has
// begun by the time an unknown address is noticed, so that page is a "not
// found" screen marked noindex, with status 200. See docs/ARCHITECTURE.md.
export const instant = false;

export const generateStaticParams = () => collections.map(({ slug }) => ({ slug }));

const find = async (params) => {
  const { slug } = await params;
  return collections.find((collection) => collection.slug === slug);
};

export async function generateMetadata({ params }) {
  const collection = await find(params);
  if (!collection) return {};
  return {
    title: collection.name,
    description: collection.intro,
    alternates: { canonical: `/collections/${collection.slug}` },
  };
}

export default async function CollectionPage({ params, searchParams }) {
  const collection = await find(params);
  if (!collection) notFound();
  const [categories, counts] = await Promise.all([getCategories(), getCollectionCounts()]);

  return (
    <CataloguePage
      title={collection.name}
      intro={collection.intro}
      count={counts[collection.slug] ?? 0}
      categories={categories}
    >
      <Listing
        path={`/collections/${collection.slug}`}
        scope={{ collection: collection.slug }}
        searchParams={searchParams}
      />
    </CataloguePage>
  );
}
