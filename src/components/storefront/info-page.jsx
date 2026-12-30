import { siteConfig } from "@/config/site";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";

/** Help and legal pages: a title on the left, the text on the right. */
export function InfoPage({ title, intro, legal = false, children }) {
  return (
    <div className="page-gutter">
      <div className="mx-auto max-w-page">
        <Breadcrumbs trail={[]} current={title} />
        <div className="mt-6 grid gap-x-6 gap-y-10 md:grid-cols-12">
          <h1 className="animate-focus-in type-title text-balance md:col-span-4">{title}</h1>
          <div className="long-read md:col-span-7 md:col-start-6">
            {intro ? <p className="lead">{intro}</p> : null}
            {legal && !siteConfig.legalApproved ? (
              <p className="border-l-2 border-warning pl-4 text-base">
                Draft. This text has not been approved by the store yet.
              </p>
            ) : null}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
