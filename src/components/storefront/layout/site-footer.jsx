import Link from "next/link";
import { cn } from "cn";
import { siteConfig } from "@/config/site";
import { footerNav, legalNav } from "@/config/navigation";

const linkStyle = "inline-flex min-h-11 items-center lowercase underline-offset-4 hover:underline md:min-h-7";

export function SiteFooter({ categories }) {
  const shop = {
    title: "Shop",
    links: [
      { label: "All pieces", href: "/shop" },
      ...categories.map(({ slug, name }) => ({ label: name, href: `/shop/${slug}` })),
    ],
  };

  // Accounts without an address in config/site.js are left out.
  const social = siteConfig.social.filter(({ href }) => href);

  return (
    <footer className="page-gutter pt-16 pb-8 md:pt-24">
      <div className="mx-auto grid max-w-page grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-12 md:gap-x-6">
        <p
          className={cn(
            "col-span-2 font-mono text-4xl font-extrabold tracking-tighter uppercase lg:text-5xl",
            social.length > 0 ? "md:col-span-4" : "md:col-span-6",
          )}
          translate="no"
        >
          {siteConfig.name}
        </p>
        <nav aria-label="Footer" className="contents">
          {[shop, ...footerNav].map((group) => (
            <div key={group.title} className="md:col-span-2">
              <h2 className="text-muted-foreground lowercase">{group.title}</h2>
              <ul className="mt-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkStyle}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {social.length > 0 ? (
          <div className="md:col-span-2">
            <h2 className="text-muted-foreground lowercase">Follow</h2>
            <ul className="mt-2">
              {social.map(({ label, href }) => (
                <li key={label}>
                  <a href={href} className={linkStyle}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-8 text-sm md:col-span-12 md:mt-16">
          <ul className="flex gap-x-8">
            {legalNav.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center lowercase underline underline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">
            © {siteConfig.copyrightYear} <span translate="no">{siteConfig.name}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
