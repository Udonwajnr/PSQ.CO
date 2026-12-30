import { NoticePage } from "@/components/storefront/notice-page";

export const metadata = { title: "Privacy policy", robots: { index: false } };

/** PLACEHOLDER: the policy must come from the client before launch. */
export default function PrivacyPage() {
  return (
    <NoticePage title="Privacy policy" link={{ href: "/contact", label: "Contact" }}>
      The full policy will be published here before the store opens. For now this site keeps only your cart,
      and only in your own browser.
    </NoticePage>
  );
}
