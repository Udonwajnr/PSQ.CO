import Link from "next/link";
import { siteConfig } from "@/config/site";
import { InfoPage } from "@/components/storefront/info-page";

export const metadata = {
  title: "Privacy policy",
  alternates: { canonical: "/privacy" },
  robots: { index: siteConfig.legalApproved },
};

/**
 * DRAFT. It describes what this software does today, so change it when that changes. The client and
 * someone who knows the law must approve it, then set `legalApproved` in config/site.js.
 */
export default function PrivacyPage() {
  const { name } = siteConfig;
  return (
    <InfoPage
      title="Privacy policy"
      intro={`What ${name} knows about you, why, and how to have it changed or erased.`}
      legal
    >
      <h2>What we keep, and why</h2>
      <ul>
        <li>
          <strong>When you order:</strong> your name, email address, phone number, delivery address and what
          you bought. We need these to deliver the order and to answer questions about it.
        </li>
        <li>
          <strong>When you open an account:</strong> your name, email address, a scrambled form of your
          password that nobody can read, and any addresses or photo you add.
        </li>
        <li>
          <strong>When you write to us:</strong> your name, email address and message.
        </li>
        <li>
          <strong>When you sign up for news:</strong> your email address.
        </li>
        <li>
          <strong>To keep the site safe:</strong> short-lived counts of attempts, such as failed sign-ins.
          They are stored in scrambled form, without a readable address. For signed-in devices we keep the
          name of the browser, so you can see where you are signed in.
        </li>
      </ul>
      <h2>Payments</h2>
      <p>
        You pay on Paystack’s own page. Paystack receives your card or bank details and we do not. We send
        Paystack your email address, the amount and a reference, and keep the result of the payment.
      </p>
      <h2>Who else receives your details</h2>
      <p>
        Only those who need them to do the job: Paystack for payments, the carrier who brings your parcel, and
        the companies that host this site and send its emails. We do not sell your details.
      </p>
      <h2>Cookies</h2>
      <p>
        We use only the cookies the shop needs: one remembers your cart for up to 30 days, one keeps you
        signed in for up to 30 days, and one brings you back to your order after paying. There are no
        advertising or tracking cookies, which is why there is no cookie banner.
      </p>
      <h2>How long we keep it</h2>
      <p>
        Records of orders are kept for as long as the law asks a business to keep them. Your account is kept
        until you delete it. Messages and newsletter addresses are kept until they are no longer needed or you
        ask us to erase them.
      </p>
      <h2>Your choices</h2>
      <p>
        You can see and change your details in your <Link href="/account">account</Link>, and delete the
        account there. You can also ask us for a copy of what we hold, to correct it, to erase it, or to take
        you off the newsletter list. <Link href="/contact">Write to us</Link>. If you are not happy with our
        answer, you can complain to the Nigeria Data Protection Commission.
      </p>
      <h2>Changes</h2>
      <p>If this policy changes, the new version appears on this page.</p>
    </InfoPage>
  );
}
