"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SignOutButton } from "@/components/shared/sign-out-button";

const pages = [
  { label: "Overview", href: "/account" },
  { label: "Profile", href: "/account/profile" },
  { label: "Addresses", href: "/account/addresses" },
  { label: "Orders", href: "/account/orders" },
];
const item = "inline-flex min-h-11 items-center whitespace-nowrap underline-offset-[6px]";

/** The links are in the page's first bytes; which one is current follows, because an order's address is not known then. */
export function AccountNav() {
  return (
    <Suspense fallback={<Links pathname="" />}>
      <CurrentLinks />
    </Suspense>
  );
}

const CurrentLinks = () => <Links pathname={usePathname()} />;

function Links({ pathname }) {
  return (
    <nav aria-label="Account" className="lowercase">
      <ul className="flex flex-wrap gap-x-6 max-md:border-b max-md:pb-2 md:flex-col">
        {pages.map(({ label, href }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={
                pathname === href || (href !== "/account" && pathname.startsWith(`${href}/`))
                  ? "page"
                  : undefined
              }
              className={`${item} hover:underline aria-[current=page]:underline`}
            >
              {label}
            </Link>
          </li>
        ))}
        <li className="md:mt-6">
          <SignOutButton className={`${item} text-muted-foreground lowercase hover:underline`} />
        </li>
      </ul>
    </nav>
  );
}
