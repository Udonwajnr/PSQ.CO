/** Storefront links. Every href here must have a page. */
export const storefrontNav = [
  { label: "Shop", href: "/shop" },
  { label: "Limited collection", href: "/collections/after-dark" },
  { label: "About", href: "/about" },
  { label: "Blog", href: "/blog" },
];

/** The footer puts a "Shop" group before these, made from the live categories. */
export const footerNav = [
  {
    title: "Help",
    links: [
      { label: "Delivery and returns", href: "/delivery-and-returns" },
      { label: "Size guide", href: "/size-guide" },
      { label: "Questions", href: "/faq" },
      { label: "Find your order", href: "/order/find" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "The brand", href: "/about" },
      { label: "Blog", href: "/blog" },
      { label: "Account", href: "/account" },
    ],
  },
];

export const legalNav = [
  { label: "Privacy policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];
