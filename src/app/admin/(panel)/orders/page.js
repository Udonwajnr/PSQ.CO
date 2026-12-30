import Link from "next/link";
import {
  options,
  orderStatus,
  paymentStatus,
  refundStatus,
  stockStatus,
  withoutPage,
} from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { formatDateTime } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { countOrders, listOrders, listOrdersSchema } from "@/server/modules/orders";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { LinkTabs } from "@/components/admin/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Orders" };

/** Each tab is a pile of work. */
const VIEWS = [
  { name: "All", keep: {} },
  { name: "Needs attention", keep: { attention: "true" }, count: "attention" },
  ...[
    "CONFIRMED",
    "PROCESSING",
    "READY_FOR_SHIPMENT",
    "SHIPPED",
    "DELIVERED",
    "PENDING_PAYMENT",
    "CANCELLED",
  ].map((status) => ({ name: orderStatus[status].label, keep: { status }, count: status })),
];
const any = { value: "", label: "Any" };
const FIELDS = [
  { name: "q", label: "Search", type: "search", placeholder: "Number, name, email or phone" },
  { name: "payment", label: "Payment", type: "select", options: [any, ...options(paymentStatus)] },
  { name: "stock", label: "Stock", type: "select", options: [any, ...options(stockStatus)] },
  {
    name: "refund",
    label: "Refund",
    type: "select",
    options: [any, ...options(refundStatus).filter(({ value }) => value !== "NONE")],
  },
  { name: "from", label: "Placed from", type: "date" },
  { name: "to", label: "Placed until", type: "date" },
  {
    name: "sort",
    label: "Order by",
    type: "select",
    options: [
      { value: "", label: "Newest" },
      { value: "oldest", label: "Oldest" },
      { value: "total", label: "Highest total" },
    ],
  },
];

export default async function OrdersPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/orders", "orders.read");
  const { query, problem } = await readPageQuery(listOrdersSchema, searchParams);
  const [{ items, pagination }, counts] = await Promise.all([listOrders(actor, query), countOrders(actor)]);
  const { status, attention } = query;
  const keep = { ...(status ? { status } : {}), ...(attention ? { attention } : {}) };
  return (
    <>
      <PageHeader title="Orders" description="From payment to delivery. Open an order to work on it." />
      <LinkTabs
        label="Orders by step"
        tabs={VIEWS.map(({ name, keep: view, count }) => ({
          name,
          count: counts[count],
          href: `/admin/orders${Object.keys(view).length ? `?${new URLSearchParams(view)}` : ""}`,
          current: view.status === status && view.attention === attention,
        }))}
      />
      <Filters fields={FIELDS} values={withoutPage(query)} keep={keep} problem={problem} />
      {items.length === 0 ? (
        <NothingHere title="No orders here">Try another step, or clear the filters.</NothingHere>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="text-right">Pieces</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Placed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="inline-flex min-h-8 items-center font-medium underline-offset-4 hover:underline"
                    >
                      {order.number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="block max-w-52 truncate">{order.customer}</span>
                    <span className="block max-w-52 truncate text-xs text-muted-foreground">
                      {order.email}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1.5">
                      <StatusBadge state={orderStatus[order.status]} />
                      {order.needsAttention ? (
                        <StatusBadge state={{ label: "Needs attention", tone: "bad" }} />
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge state={paymentStatus[order.paymentStatus]} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {stockStatus[order.stockStatus].label}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{order.itemCount}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatPrice(order.total)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(order.placedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager path="/admin/orders" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
