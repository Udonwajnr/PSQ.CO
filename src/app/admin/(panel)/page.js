import { Suspense } from "react";
import Link from "next/link";
import { orderStatus } from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { formatDateTime } from "@/lib/dates";
import { DEFAULT_RANGE } from "@/lib/periods";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { productSales, salesQuerySchema, salesReport } from "@/server/modules/analytics";
import { inventorySummary, listInventory } from "@/server/modules/inventory";
import { countOrders, countShipments, listOrders } from "@/server/modules/orders";
import { describeDays, periodFields, trendOf } from "@/components/admin/analytics/period";
import { SoldList } from "@/components/admin/analytics/sold-list";
import { TrendChart } from "@/components/admin/analytics/trend-chart";
import { Figure, Figures } from "@/components/admin/figure";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Facts, Panel } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Overview" };

/** Each part shows only to people with its permission, and the services check it again. */
export default async function AdminOverviewPage({ searchParams }) {
  const { actor, profile } = await requireStaffPage("/admin");
  const may = (permission) => actor.permissions.includes(permission);
  const { query, problem } = await readPageQuery(salesQuerySchema, searchParams);
  const waiting = <Skeleton className="h-64 w-full" />;
  return (
    <>
      <PageHeader title="Overview" description={`Welcome, ${profile.firstName}.`} />
      {may("orders.read") ? (
        <Suspense fallback={<Skeleton className="h-12 w-full" />}>
          <ToDo actor={actor} />
        </Suspense>
      ) : null}
      {may("analytics.read") ? (
        <>
          <Filters
            fields={periodFields(true)}
            values={{ range: DEFAULT_RANGE, ...query }}
            problem={problem}
          />
          <Suspense fallback={waiting}>
            <Sales actor={actor} query={query} />
          </Suspense>
        </>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {may("orders.read") ? (
          <Suspense fallback={waiting}>
            <RecentOrders actor={actor} />
          </Suspense>
        ) : null}
        <div className="grid gap-6">
          {may("analytics.read") ? (
            <Suspense fallback={waiting}>
              <TopProducts actor={actor} query={query} />
            </Suspense>
          ) : null}
          {may("inventory.read") ? (
            <Suspense fallback={waiting}>
              <Stock actor={actor} />
            </Suspense>
          ) : null}
        </div>
      </div>
    </>
  );
}

async function ToDo({ actor }) {
  const [orders, parcels] = await Promise.all([countOrders(actor), countShipments(actor)]);
  const piles = [
    ["need attention", orders.attention, "/admin/orders?attention=true", true],
    ["to prepare", orders.CONFIRMED, "/admin/orders?status=CONFIRMED"],
    ["being prepared", orders.PROCESSING, "/admin/orders?status=PROCESSING"],
    ["ready to send", orders.READY_FOR_SHIPMENT, "/admin/orders?status=READY_FOR_SHIPMENT"],
    ["parcels late, failed or returned", parcels.attention, "/admin/shipments?attention=true", true],
  ].filter(([, count]) => count > 0);
  if (piles.length === 0)
    return <p className="text-sm text-muted-foreground">No order is waiting for you.</p>;
  return (
    <ul aria-label="Waiting for you" className="flex flex-wrap gap-2">
      {piles.map(([label, count, href, urgent]) => (
        <li key={href}>
          <Link
            href={href}
            className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-sm hover:bg-secondary max-sm:h-11 ${urgent ? "border-destructive/50 text-destructive" : ""}`}
          >
            <span className="font-semibold tabular-nums">{count}</span> {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Sales({ actor, query }) {
  const report = await salesReport(actor, query);
  const { figures, period } = report;
  const figure = (name, format = String) => ({ value: format(figures[name].value), change: figures[name] });
  return (
    <>
      <div className="grid gap-2">
        <Figures>
          <Figure label="Total revenue" {...figure("revenue", formatPrice)} />
          <Figure label="Total orders" {...figure("placed")} />
          <Figure label="Average order value" {...figure("averageOrder", formatPrice)} />
          <Figure label="Products sold" {...figure("units")} />
          <Figure label="Pending orders" {...figure("pending")} judge={false} />
          <Figure label="Completed orders" {...figure("completed")} />
          <Figure label="Total customers" {...figure("accounts")} />
        </Figures>
        <p className="text-sm text-muted-foreground">
          {describeDays(period)}, compared with {describeDays(period.previous)}. Revenue counts payments that
          Paystack confirmed, delivery included, before refunds.
        </p>
      </div>
      <Panel title="Revenue">
        <TrendChart name="Revenue" {...trendOf(report, "revenue")} />
      </Panel>
    </>
  );
}

const more = (href, label) => (
  <Link href={href} className="text-sm underline underline-offset-4">
    {label}
  </Link>
);

async function RecentOrders({ actor }) {
  const { items } = await listOrders(actor, { pageSize: 8 });
  return (
    <Panel title="Recent orders" actions={more("/admin/orders", "All orders")} flush>
      {items.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">No orders yet.</p>
      ) : (
        <ul className="border-t">
          {items.map((order) => (
            <li key={order.id} className="border-b last:border-b-0">
              <Link
                href={`/admin/orders/${order.id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-2.5 text-sm hover:bg-muted"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{order.number}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {order.customer}, {formatDateTime(order.placedAt)}
                  </span>
                </span>
                <span className="grid justify-items-end gap-1">
                  <span className="tabular-nums">{formatPrice(order.total)}</span>
                  <StatusBadge state={orderStatus[order.status]} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

async function TopProducts({ actor, query: { grain: _grain, ...query } }) {
  const { items } = await productSales(actor, { ...query, pageSize: 5 });
  return (
    <Panel
      title="Best sellers"
      description="By revenue, in the period above."
      actions={more("/admin/analytics/products", "All products")}
    >
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing was sold in this period.</p>
      ) : (
        <SoldList items={items} />
      )}
    </Panel>
  );
}

async function Stock({ actor }) {
  const [summary, { items }] = await Promise.all([
    inventorySummary(actor),
    listInventory(actor, { level: "restock", pageSize: 5 }),
  ]);
  return (
    <Panel
      title="Inventory"
      description="Now, whatever the period."
      actions={more("/admin/inventory", "All stock")}
    >
      <Facts
        items={[
          ["Products", String(summary.products)],
          ["For sale", `${summary.available} pieces`],
          ["Set aside", `${summary.reserved} pieces`],
          ["Low", String(summary.low)],
          ["Out of stock", String(summary.out)],
          [
            "Value at cost",
            summary.value === undefined
              ? null
              : `${formatPrice(summary.value)}${summary.unitsWithoutCost > 0 ? `, without ${summary.unitsWithoutCost} pieces that have no cost price` : ""}`,
          ],
        ]}
      />
      {items.length > 0 ? (
        <>
          <h3 className="mt-5 mb-2 text-sm font-medium">Buy these next</h3>
          <ul className="space-y-1.5 text-sm">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <Link
                  href={`/admin/inventory/${item.id}`}
                  className="min-w-0 truncate underline-offset-4 hover:underline"
                >
                  {[item.name, item.variantName].filter(Boolean).join(", ")}
                </Link>
                <span className="shrink-0 tabular-nums">
                  {item.available === 0 ? "None left" : `${item.available} left`}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Panel>
  );
}
