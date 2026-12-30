/**
 * Public, non-secret store configuration. Safe to import anywhere.
 *
 * The description is a PLACEHOLDER until the client approves copy. These values
 * move to admin-managed store settings later.
 */
export const siteConfig = {
  name: "PSQ.CO",
  description: "Silver jewellery and coloured stones, made to be worn together.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  locale: "en-NG",
  currency: "NGN",
  copyrightYear: 2026,
  /** Set to true once the client has approved /privacy and /terms. Until then both say "Draft". */
  legalApproved: false,
  // PLACEHOLDERS: null until the client confirms them. The footer and contact
  // page show each one as soon as it is set here. Contact messages are emailed to `email`.
  contact: { email: null, phone: null, studio: null },
  social: [
    { label: "Instagram", href: null },
    { label: "TikTok", href: null },
    { label: "X", href: null },
  ],
};
