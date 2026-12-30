import Link from "next/link";
import { HOLD_MINUTES, PAY_WITHIN_HOURS, RETURN_WITHIN_DAYS } from "@/config/order-policy";
import { siteConfig } from "@/config/site";
import { InfoPage } from "@/components/storefront/info-page";

export const metadata = {
  title: "Terms and conditions",
  alternates: { canonical: "/terms" },
  robots: { index: siteConfig.legalApproved },
};

/**
 * DRAFT. It follows how the shop works today. The client and someone who knows the law must approve it,
 * add the registered business name and address, then set `legalApproved` in config/site.js.
 */
export default function TermsPage() {
  const { name } = siteConfig;
  return (
    <InfoPage
      title="Terms and conditions"
      intro={`What you can expect from ${name} when you buy something, and what we expect from you.`}
      legal
    >
      <h2>Orders</h2>
      <p>
        Placing an order is your offer to buy. We accept it when your payment is confirmed. If we cannot
        supply something you have paid for, we tell you and refund it.
      </p>
      <h2>Prices and payment</h2>
      <p>
        Prices are in Nigerian naira. The total you see before placing the order, delivery included, is the
        total you pay. Payment goes through Paystack. While you pay, your pieces are set aside for{" "}
        {HOLD_MINUTES} minutes. An order that is not paid within {PAY_WITHIN_HOURS} hours is cancelled.
      </p>
      <h2>The pieces</h2>
      <p>
        Hammer marks, small differences in shape and differences in natural stones are part of the work, not
        faults. Colours can look different from one screen to another.
      </p>
      <h2>Delivery</h2>
      <p>
        Delivery times are estimates. Please check your address before you order, since a parcel sent to an
        address you typed wrongly may have to be paid for again. More is on the{" "}
        <Link href="/delivery-and-returns">delivery and returns page</Link>.
      </p>
      <h2>Cancelling and returns</h2>
      <p>
        You can cancel an unpaid order yourself. After paying, ask us before the parcel leaves. You can ask to
        return a piece within {RETURN_WITHIN_DAYS} days of delivery. It should be unworn and in its packaging.
        Once we have checked it, we refund the way you paid. A piece that arrives damaged or is not what you
        ordered is ours to put right.
      </p>
      <h2>Your account</h2>
      <p>
        Keep your password to yourself, and tell us if you think someone else has used your account. We may
        close an account that is used for fraud.
      </p>
      <h2>Photographs and text</h2>
      <p>The photographs, text and designs on this site belong to {name} or are used with permission.</p>
      <h2>The law</h2>
      <p>
        These terms follow the law of the Federal Republic of Nigeria. Nothing here takes away the rights the
        law gives you as a consumer.
      </p>
      <p>
        Questions about these terms? <Link href="/contact">Write to us</Link>.
      </p>
    </InfoPage>
  );
}
