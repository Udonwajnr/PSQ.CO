import { notFound } from "next/navigation";
import { ComponentSamples } from "@/components/design-system/component-samples";
import { lineControl } from "@/components/storefront/line-control";

export const metadata = { title: "Design system", robots: { index: false } };

const swatches = [
  ["Background", "bg-background"],
  ["Foreground", "bg-foreground"],
  ["Muted text", "bg-muted-foreground"],
  ["Secondary", "bg-secondary"],
  ["Border", "bg-border"],
  ["Success", "bg-success"],
  ["Warning", "bg-warning"],
  ["Info", "bg-info"],
  ["Destructive", "bg-destructive"],
];

/** Internal reference, served in development only. */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <div className="mx-auto w-full max-w-page page-gutter py-16">
      <h1 className="type-display">Design system</h1>

      <section className="mt-20 flex flex-col gap-6">
        <h2 className="type-title">Type</h2>
        <p className="type-heading">Heading: section and product names</p>
        <p className="max-w-prose type-note">
          Note: a short passage in the brand voice, about 40 words at most.
        </p>
        <p className="max-w-prose">Body: 16px, for everything people read at length.</p>
        <p className="text-sm text-muted-foreground">Small: supporting details</p>
      </section>

      <section className="mt-20">
        <h2 className="type-title">Colour</h2>
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {swatches.map(([label, swatch]) => (
            <li key={swatch}>
              <div className={`h-20 border ${swatch}`} />
              <p className="mt-2 text-sm">{label}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20">
        <h2 className="mb-8 type-title">Storefront components</h2>
        <ComponentSamples id="storefront" buttonSize="xl" controlClass={lineControl} />
      </section>

      <section className="mt-20">
        <h2 className="mb-8 type-title">Admin components</h2>
        <div data-surface="admin" className="rounded-lg border bg-background p-6 text-sm text-foreground">
          <ComponentSamples id="admin" />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Dialogs open on the page body, so here they show storefront colours. Inside /admin they use admin
          colours.
        </p>
      </section>
    </div>
  );
}
