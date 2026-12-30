import { BrandStory } from "@/components/storefront/home/brand-story";
import { CampaignBanner } from "@/components/storefront/home/campaign-banner";
import { CategoryShowcase } from "@/components/storefront/home/category-showcase";
import { FeaturedCollections } from "@/components/storefront/home/featured-collections";
import { Hero } from "@/components/storefront/home/hero";
import { InstagramGallery } from "@/components/storefront/home/instagram-gallery";
import { Newsletter } from "@/components/storefront/home/newsletter";
import { PopularProducts } from "@/components/storefront/home/popular-products";
import { getCategories, getHomepage } from "@/server/cache/catalogue";
import { MotionScope } from "@/components/storefront/motion/motion-scope";

/** Section order follows docs/references/homepage.webp, with collections and the campaign added. */
/** The piece shown over the campaign photograph. PLACEHOLDER until campaigns are managed in the admin. */
const CAMPAIGN_PRODUCT = "magenta-block-ring";

export default async function HomePage() {
  const [{ featured, counts, campaign }, categories] = await Promise.all([
    getHomepage(CAMPAIGN_PRODUCT),
    getCategories(),
  ]);

  return (
    <MotionScope>
      <Hero />
      <PopularProducts products={featured} />
      <BrandStory />
      <CategoryShowcase categories={categories.filter((category) => !category.parent)} />
      <FeaturedCollections counts={counts} />
      <CampaignBanner product={campaign} />
      <Newsletter />
      <InstagramGallery />
    </MotionScope>
  );
}
