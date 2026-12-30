import { TextLink } from "@/components/storefront/text-link";

/** A page whose content or feature belongs to a later phase. It says so plainly. */
export function NoticePage({ title, children, link }) {
  return (
    <div className="page-gutter py-16 md:py-28">
      <div className="mx-auto grid max-w-page gap-x-6 gap-y-8 md:grid-cols-12">
        <h1 className="animate-focus-in type-title md:col-span-6">{title}</h1>
        <div className="md:col-span-5 md:col-start-7">
          <p className="max-w-prose text-lg">{children}</p>
          <TextLink href={link.href} className="mt-4">
            {link.label}
          </TextLink>
        </div>
      </div>
    </div>
  );
}
