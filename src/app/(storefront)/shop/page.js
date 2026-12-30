import { CataloguePage } from "@/components/storefront/products/catalogue-page";
import { getCategories } from "@/server/cache/catalogue";
import { Listing } from "../_components/listing";

export const metadata = {
  title: "Shop",
  description: "Rings, earrings, necklaces and bracelets in silver.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage({ searchParams }) {
  const categories = await getCategories();
  const top = categories.filter((category) => !category.parent);

  return (
    <CataloguePage
      title="All pieces"
      intro="Everything we have right now. Mix silver with colour, or don’t."
      count={top.reduce((total, category) => total + category.count, 0)}
      categories={categories}
      current=""
    >
      <Listing path="/shop" searchParams={searchParams} />
    </CataloguePage>
  );
}
