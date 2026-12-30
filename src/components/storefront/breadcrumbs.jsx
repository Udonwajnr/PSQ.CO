import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { siteConfig } from "@/config/site";
import { CLOSE_PRODUCT } from "@/lib/transitions";
import { JsonLd } from "@/components/storefront/json-ld";

export function Breadcrumbs({ trail, current }) {
  const steps = [{ label: "Main", href: "/" }, ...trail];
  return (
    <nav aria-label="Breadcrumb" data-arrive="" className="text-sm lowercase">
      <JsonLd
        data={{
          "@type": "BreadcrumbList",
          itemListElement: [
            ...steps.map(({ label, href }, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: label,
              item: new URL(href, siteConfig.url).href,
            })),
            { "@type": "ListItem", position: steps.length + 1, name: current },
          ],
        }}
      />
      <ol className="flex flex-wrap items-center gap-x-2">
        {steps.map((step) => (
          <li key={step.href} className="flex items-center gap-2">
            <Link
              href={step.href}
              transitionTypes={[CLOSE_PRODUCT]}
              className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
            >
              {step.label}
            </Link>
            <ChevronRightIcon aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
          </li>
        ))}
        <li aria-current="page" className="text-muted-foreground">
          {current}
        </li>
      </ol>
    </nav>
  );
}
