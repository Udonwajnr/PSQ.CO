"use client";

import { useState } from "react";
import Link from "next/link";
import { storefrontNav } from "@/config/navigation";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SearchPanel } from "@/components/storefront/layout/search-panel";

const secondary = [
  ...storefrontNav.slice(1),
  { label: "Contact", href: "/contact" },
  { label: "Account", href: "/account" },
];

export function MobileNav({ categories }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="flex md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className="min-h-11 px-3 lowercase">Menu</SheetTrigger>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="overflow-y-auto overscroll-contain page-gutter pb-8 text-base duration-500 ease-settle data-[side=right]:w-full data-[side=right]:border-0 data-[side=right]:data-ending-style:translate-x-full data-[side=right]:data-starting-style:translate-x-full data-[side=right]:sm:max-w-none"
        >
          <div className="flex items-center justify-between py-1.5">
            <SheetTitle className="text-base font-normal lowercase">Menu</SheetTitle>
            <SheetClose className="-mr-3 min-h-11 px-3 lowercase">Close</SheetClose>
          </div>
          <nav aria-label="Mobile" className="flex flex-1 flex-col justify-between gap-10">
            <ul className="menu-cascade">
              {[{ slug: "", name: "Shop all" }, ...categories].map((item, index) => (
                <li key={item.slug} className="border-b" style={{ "--i": index }}>
                  <Link
                    href={item.slug ? `/shop/${item.slug}` : "/shop"}
                    onClick={close}
                    className="flex items-start gap-1.5 py-4 type-title"
                  >
                    {item.name}
                    {item.count ? (
                      <span
                        aria-hidden="true"
                        className="text-xs font-normal tracking-normal text-muted-foreground"
                      >
                        [{String(item.count).padStart(3, "0")}]
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
            <ul>
              {secondary.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={close}
                    className="inline-flex min-h-11 items-center lowercase"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </SheetContent>
      </Sheet>
      <SearchPanel categories={categories} className="min-h-11 px-3" />
    </div>
  );
}
