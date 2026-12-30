import Link from "next/link";
import { Suspense } from "react";
import { requireCustomerPage } from "@/server/auth/session";
import { listOwnOrders } from "@/server/modules/orders";
import { AccountPlaceholder, AccountTitle } from "@/components/storefront/account/section";
import { OrderRow } from "@/components/storefront/orders/order-row";
import { TextLink } from "@/components/storefront/text-link";

export const metadata = { title: "Orders" };

export default function OrdersPage({ searchParams }) {
  return (
    <>
      <AccountTitle>Orders</AccountTitle>
      <Suspense fallback={<AccountPlaceholder />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Orders({ searchParams }) {
  const { actor } = await requireCustomerPage("/account/orders");
  const asked = Number((await searchParams).page);
  const page = Number.isInteger(asked) && asked > 0 && asked < 10_000 ? asked : 1;
  const { items, pagination } = await listOwnOrders(actor, { page });
  if (items.length === 0) {
    return (
      <div className="border-t py-6">
        <p className="max-w-prose">
          {page > 1 ? "There are no more orders." : "You have no orders yet."} Ordered without signing in?
          Those are found with their number.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-8">
          <TextLink href="/shop">Shop all pieces</TextLink>
          <TextLink href="/order/find">Find your order</TextLink>
        </div>
      </div>
    );
  }
  return (
    <>
      <ul className="border-t">
        {items.map((order) => (
          <OrderRow key={order.number} order={order} />
        ))}
      </ul>
      {pagination.totalPages > 1 ? (
        <nav aria-label="Pages of orders" className="flex items-center justify-between py-4">
          {page > 1 ? (
            <Link className="min-h-11 py-2.5 underline underline-offset-4" href={`?page=${page - 1}`}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {page} of {pagination.totalPages}
          </span>
          {page < pagination.totalPages ? (
            <Link className="min-h-11 py-2.5 underline underline-offset-4" href={`?page=${page + 1}`}>
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}
