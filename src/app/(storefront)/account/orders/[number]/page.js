import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireCustomerPage } from "@/server/auth/session";
import { getOwnOrder } from "@/server/modules/orders";
import { paymentsReady } from "@/server/modules/payments";
import { AccountPlaceholder } from "@/components/storefront/account/section";
import { OrderView } from "@/components/storefront/orders/order-view";
import { TextLink } from "@/components/storefront/text-link";

export const metadata = { title: "Order" };

export default function OrderPage({ params, searchParams }) {
  return (
    <>
      <Suspense fallback={<AccountPlaceholder />}>
        <Order params={params} searchParams={searchParams} />
      </Suspense>
      <TextLink href="/account/orders" className="mt-4">
        All orders
      </TextLink>
    </>
  );
}

async function Order({ params, searchParams }) {
  const [{ number }, { returned }] = await Promise.all([params, searchParams]);
  const { actor } = await requireCustomerPage(`/account/orders/${encodeURIComponent(number)}`);
  const order = await getOwnOrder(actor, number).catch((error) => {
    if (error.code === "NOT_FOUND") notFound();
    throw error;
  });
  return <OrderView order={order} orderRef={number} ready={paymentsReady()} returned={Boolean(returned)} />;
}
