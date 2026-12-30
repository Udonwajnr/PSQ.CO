import Link from "next/link";
import { siteConfig } from "@/config/site";
import { storefrontNav } from "@/config/navigation";
import { CartTrigger } from "@/components/storefront/layout/cart-trigger";
import { HeaderBar } from "@/components/storefront/layout/header-bar";
import { MobileNav } from "@/components/storefront/layout/mobile-nav";
import { SearchPanel } from "@/components/storefront/layout/search-panel";

const textLink = "inline-flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-6";

/** Text only, on the 12-column grid. The link list stacks at the top of a page and lies flat after that. */
export function SiteHeader({ categories }) {
  return (
    <HeaderBar>
      <div className="mx-auto flex max-w-page items-center justify-between py-1.5 lowercase md:grid md:grid-cols-12 md:items-start md:gap-x-6 md:py-6 md:transition-[padding] md:duration-300 md:group-data-[place=page]/header:py-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center font-mono font-extrabold tracking-tight whitespace-nowrap uppercase md:col-span-3 md:min-h-6 lg:col-span-2"
          translate="no"
        >
          {siteConfig.name}
        </Link>
        <div className="max-md:hidden md:col-span-2 lg:col-span-4 lg:group-data-[place=page]/header:col-span-2">
          <SearchPanel categories={categories} className={textLink} />
        </div>
        <nav
          aria-label="Main"
          className="max-md:hidden md:col-span-4 lg:group-data-[place=page]/header:col-span-6"
        >
          <ul className="lg:group-data-[place=page]/header:flex lg:group-data-[place=page]/header:justify-center lg:group-data-[place=page]/header:gap-8">
            {storefrontNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={textLink}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <MobileNav categories={categories} />
        <div className="flex justify-end gap-6 md:col-span-3 lg:col-span-2 lg:gap-10">
          <Link href="/account" className={`${textLink} max-md:hidden`}>
            Account
          </Link>
          <CartTrigger className={textLink} />
        </div>
      </div>
    </HeaderBar>
  );
}
