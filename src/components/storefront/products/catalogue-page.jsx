import { Suspense } from "react";
import Link from "next/link";
import { formatCount } from "@/lib/catalogue";
import { PageTransition } from "@/components/storefront/motion/page-transition";

/** The frame shared by the shop, category and collection pages. The products arrive as `children`. */
export function CataloguePage({ title, intro, count, categories, current, children }) {
  // Top level, plus the branch being looked at.
  const branch = categories.find((category) => category.slug === current);
  const open = new Set([current, ...(branch?.trail ?? []).map(({ slug }) => slug)]);
  const listed = categories.filter((category) => !category.parent || open.has(category.parent.slug));

  return (
    <PageTransition>
      <div className="page-gutter pt-6 md:pt-10">
        <div className="mx-auto max-w-page">
          <div className="grid gap-y-10 md:grid-cols-2 md:gap-x-6">
            <nav aria-label="Categories" className="max-md:order-2">
              <h2 className="type-title text-muted-foreground max-md:sr-only">Categories</h2>
              <ul className="flex flex-wrap gap-x-6 lowercase md:mt-2 md:ml-[17%] md:block">
                {[{ slug: "", name: "All", trail: [] }, ...listed].map((category) => (
                  <li key={category.slug} style={{ paddingInlineStart: `${category.trail.length}em` }}>
                    <Link
                      href={category.slug ? `/shop/${category.slug}` : "/shop"}
                      aria-current={current === category.slug ? "page" : undefined}
                      className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground aria-[current]:text-foreground aria-[current]:underline md:min-h-7"
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="self-end">
              <h1 className="flex animate-focus-in items-start gap-2 type-title md:text-[clamp(2.5rem,1.5rem+3vw,5rem)]">
                {title}
                <span aria-hidden="true" className="text-xs font-normal tracking-normal">
                  {formatCount(count)}
                </span>
              </h1>
              <p className="mt-4 max-w-[44ch] type-note">{intro}</p>
            </div>
          </div>
          <div className="mt-8 md:mt-14">
            <Suspense fallback={<ProductsLoading />}>{children}</Suspense>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}

function ProductsLoading() {
  return (
    <div role="status">
      <span className="sr-only">Loading pieces</span>
      <div className="h-28 border-y" />
      <div
        aria-hidden="true"
        className="mt-8 grid grid-cols-2 gap-4 md:mt-12 md:grid-cols-4 lg:grid-cols-6 lg:gap-6"
      >
        {[1, 2, 3, 4, 5, 6].map((place) => (
          <div key={place} className="aspect-[4/5] bg-secondary motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}
