import Link from "next/link";
import { returnStatus, withoutPage } from "@/config/admin-labels";
import { formatDateTime } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { listReturns, listReturnsSchema } from "@/server/modules/orders";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { ReturnActions } from "@/components/admin/return-actions";
import { NothingHere } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { LinkTabs } from "@/components/admin/tabs";

export const metadata = { title: "Returns" };

export default async function ReturnsPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/returns", "returns.read");
  const { query } = await readPageQuery(listReturnsSchema, searchParams);
  const { items, pagination } = await listReturns(actor, query);
  const may = (permission) => actor.permissions.includes(permission);
  return (
    <>
      <PageHeader
        title="Returns"
        description="Stock goes up only after someone has checked the piece. Refunds are made in the Paystack dashboard."
      />
      <LinkTabs
        label="Returns by step"
        tabs={[
          { name: "All", href: "/admin/returns", current: !query.status },
          ...Object.entries(returnStatus).map(([status, { label }]) => ({
            name: label,
            href: `/admin/returns?status=${status}`,
            current: query.status === status,
          })),
        ]}
      />
      {items.length === 0 ? (
        <NothingHere title="No returns here">Customers ask for a return on their order page.</NothingHere>
      ) : (
        <ul className="rounded-lg border">
          {items.map((request) => (
            <li
              key={request.id}
              className="flex flex-wrap items-start justify-between gap-4 border-t px-4 py-4 text-sm first:border-t-0"
            >
              <div className="max-w-prose min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {request.quantity} × {[request.name, request.variantName].filter(Boolean).join(", ")}
                  <StatusBadge state={returnStatus[request.status]} />
                </p>
                <p className="[overflow-wrap:anywhere]">{request.reason}</p>
                {request.staffNote ? (
                  <p className="text-muted-foreground">Staff: {request.staffNote}</p>
                ) : null}
                <p className="text-muted-foreground">
                  {may("orders.read") ? (
                    <Link
                      href={`/admin/orders/${request.order.id}`}
                      className="inline-flex min-h-8 items-center underline underline-offset-4"
                    >
                      {request.order.number}
                    </Link>
                  ) : (
                    request.order.number
                  )}
                  , asked {formatDateTime(request.createdAt)}
                  {request.handledByName ? `, handled by ${request.handledByName}` : ""}
                  {request.status === "INSPECTED"
                    ? request.restocked
                      ? ", back in stock"
                      : ", not put back in stock"
                    : ""}
                </p>
              </div>
              {may("returns.manage") ? <ReturnActions request={request} /> : null}
            </li>
          ))}
        </ul>
      )}
      <Pager path="/admin/returns" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
