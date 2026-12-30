/** Storefront links. Every href here must have a page. */
export const storefrontNav = [
  { label: "Shop", href: "/shop" },
  { label: "Limited collection", href: "/collections/after-dark" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

/** The footer puts a "Shop" group before these, made from the live categories. */
export const footerNav = [
  {
    title: "About",
    links: [
      { label: "The brand", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Account", href: "/account" },
      { label: "Find your order", href: "/order/find" },
    ],
  },
];

export const legalNav = [
  { label: "Privacy policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];
