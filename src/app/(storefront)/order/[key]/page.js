import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getOwnOrder } from "@/server/modules/orders";
import { paymentsReady } from "@/server/modules/payments";
import { AccountPlaceholder } from "@/components/storefront/account/section";
import { OrderView } from "@/components/storefront/orders/order-view";

export const metadata = {
  title: "Your order",
  robots: { index: false, follow: false },
  // The address of this page is the key to the order: never tell another website.
  referrer: "same-origin",
};

export default function PrivateOrderPage({ params, searchParams }) {
  return (
    <div className="page-gutter py-8 md:py-16">
      <div className="mx-auto max-w-4xl">
        <Suspense fallback={<AccountPlaceholder />}>
          <PrivateOrder params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

/** Whoever has the key may see the order. A number does not work here. */
async function PrivateOrder({ params, searchParams }) {
  await connection();
  const [{ key }, { returned }] = await Promise.all([params, searchParams]);
  const order = await getOwnOrder(null, key).catch((error) => {
    if (error.code === "NOT_FOUND") notFound();
    throw error;
  });
  return (
    <OrderView order={order} orderRef={key} ready={paymentsReady()} returned={Boolean(returned)} guest />
  );
}
