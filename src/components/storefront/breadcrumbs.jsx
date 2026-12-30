import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { CLOSE_PRODUCT } from "@/lib/transitions";

export function Breadcrumbs({ trail, current }) {
  return (
    <nav aria-label="Breadcrumb" data-arrive="" className="text-sm lowercase">
      <ol className="flex flex-wrap items-center gap-x-2">
        {[{ label: "Main", href: "/" }, ...trail].map((step) => (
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
