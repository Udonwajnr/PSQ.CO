import { Suspense } from "react";
import { FindOrderForm } from "@/components/storefront/orders/find-order-form";
import { TextLink } from "@/components/storefront/text-link";

export const metadata = { title: "Find your order", robots: { index: false } };

export default function FindOrderPage({ searchParams }) {
  return (
    <div className="page-gutter py-16 md:py-28">
      <div className="mx-auto grid max-w-page gap-x-6 gap-y-8 md:grid-cols-12">
        <div className="md:col-span-6">
          <h1 className="animate-focus-in type-title">Find your order</h1>
          <Suspense>
            <FromPaystack searchParams={searchParams} />
          </Suspense>
          <p className="mt-6 max-w-prose text-lg">
            Ordered without an account? We’ll email you the private link to your order.
          </p>
          <TextLink href="/account/orders" className="mt-2">
            Orders in your account
          </TextLink>
        </div>
        <div className="md:col-span-5 md:col-start-8">
          <FindOrderForm />
        </div>
      </div>
    </div>
  );
}

/** Someone came back from Paystack in another browser, so we don't know which order it was. */
async function FromPaystack({ searchParams }) {
  if (!(await searchParams).returned) return null;
  return (
    <p role="status" className="mt-6 max-w-prose border border-foreground p-4">
      We couldn’t tell which order you were paying for. If you paid, the order still updates by itself. Find
      it here to see how it went.
    </p>
  );
}
