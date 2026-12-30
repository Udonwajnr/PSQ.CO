import Link from "next/link";
import { HOLD_MINUTES, PAY_WITHIN_HOURS, RETURN_WITHIN_DAYS } from "@/config/order-policy";
import { InfoPage } from "@/components/storefront/info-page";

export const metadata = {
  title: "Questions and answers",
  description: "Ordering, paying, delivery, returns and looking after your pieces.",
  alternates: { canonical: "/faq" },
};

const groups = [
  {
    title: "Ordering",
    items: [
      {
        q: "Do I need an account?",
        a: "No. You can order as a guest and follow the order from a private link. An account keeps your addresses and past orders in one place.",
      },
      {
        q: "Does putting something in my cart reserve it?",
        a: `No. A piece is set aside for ${HOLD_MINUTES} minutes when you start to pay, and it is yours once the payment is confirmed.`,
      },
      {
        q: "Can I change my order?",
        a: "Not after you have placed it. If it isn’t paid yet, cancel it on the order page and order again. If it is paid, ask us from the same page.",
      },
      {
        q: "Will my piece look exactly like the photograph?",
        a: "Close, but not exactly. Hammer marks fall where they fall, and natural stones differ in colour and pattern.",
      },
    ],
  },
  {
    title: "Paying",
    items: [
      {
        q: "How can I pay?",
        a: "Through Paystack, on Paystack’s own secure page. It shows the ways to pay that are available to you. We never see or keep your card details.",
      },
      {
        q: "My payment failed. What now?",
        a: `Your order is still there. Open it and try again within ${PAY_WITHIN_HOURS} hours, after which an unpaid order is cancelled. If your bank says you paid and your order doesn’t, don’t pay twice: write to us.`,
      },
    ],
  },
  {
    title: "Delivery and returns",
    items: [
      {
        q: "Where do you deliver?",
        a: (
          <>
            Within Nigeria. Prices and times are on the{" "}
            <Link href="/delivery-and-returns">delivery and returns page</Link>.
          </>
        ),
      },
      {
        q: "Where is my parcel?",
        a: (
          <>
            On your order page. If you don’t have the link, <Link href="/order/find">find your order</Link>{" "}
            with its number and your email address.
          </>
        ),
      },
      {
        q: "Can I send something back?",
        a: `Yes. Ask from your order page within ${RETURN_WITHIN_DAYS} days of delivery.`,
      },
    ],
  },
  {
    title: "Your pieces",
    items: [
      {
        q: "How do I find my size?",
        a: (
          <>
            With a strip of paper. The <Link href="/size-guide">size guide</Link> shows how.
          </>
        ),
      },
      {
        q: "My silver has gone dark. Is it broken?",
        a: (
          <>
            No, that is what silver does. Here is{" "}
            <Link href="/blog/how-to-look-after-silver">how to bring it back</Link>.
          </>
        ),
      },
      {
        q: "Do you repair pieces?",
        a: (
          <>
            <Link href="/contact">Tell us</Link> which piece it is and what happened, and we’ll say what is
            possible.
          </>
        ),
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <InfoPage title="Questions and answers">
      {groups.map(({ title, items }) => (
        <section key={title} className="max-w-none!">
          <h2 className="type-heading text-2xl">{title}</h2>
          <div className="mt-3 border-t border-foreground">
            {items.map(({ q, a }) => (
              <details key={q} className="group/faq border-b">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-3 font-medium [&::-webkit-details-marker]:hidden">
                  {q}
                  <span
                    aria-hidden="true"
                    className="relative size-4 shrink-0 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-current after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-current after:transition-[scale] after:duration-300 group-open/faq:after:scale-y-0"
                  />
                </summary>
                <p className="max-w-[62ch] pb-6 text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <p>
        Something else? <Link href="/contact">Write to us</Link>.
      </p>
    </InfoPage>
  );
}
