import { NoticePage } from "@/components/storefront/notice-page";

export const metadata = { title: "Terms", robots: { index: false } };

/** PLACEHOLDER: the terms must come from the client before launch. */
export default function TermsPage() {
  return (
    <NoticePage title="Terms and conditions" link={{ href: "/contact", label: "Contact" }}>
      Terms of sale, delivery and returns will be published here before the store opens. Nothing can be
      ordered yet.
    </NoticePage>
  );
}
