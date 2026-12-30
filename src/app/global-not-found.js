import StorefrontLayout from "./(storefront)/layout";
import NotFound from "./(storefront)/not-found";
import { siteConfig } from "@/config/site";

export const metadata = { title: `Page not found | ${siteConfig.name}` };

/** Unmatched URLs. Needed because the app has two root layouts and no shared one. */
export default function GlobalNotFound() {
  return (
    <StorefrontLayout>
      <NotFound />
    </StorefrontLayout>
  );
}
