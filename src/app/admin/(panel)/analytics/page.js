import { formatPrice } from "@/lib/catalogue";
import { DEFAULT_RANGE } from "@/lib/periods";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { salesQuerySchema, salesReport } from "@/server/modules/analytics";
import { describeDays, periodFields, trendOf } from "@/components/admin/analytics/period";
import { AnalyticsTabs } from "@/components/admin/analytics/tabs";
import { TrendChart } from "@/components/admin/analytics/trend-chart";
import { Figure, Figures } from "@/components/admin/figure";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Panel } from "@/components/admin/section";

export const metadata = { title: "Sales analytics" };

export default async function SalesPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/analytics", "analytics.read");
  const { query, problem } = await readPageQuery(salesQuerySchema, searchParams);
  const report = await salesReport(actor, query);
  const { figures, period } = report;
  const figure = (name, format = String) => ({ value: format(figures[name].value), change: figures[name] });
  return (
    <>
      <PageHeader
        title="Analytics"
        description={`${describeDays(period)}, compared with ${describeDays(period.previous)}. Lagos time.`}
      />
      <AnalyticsTabs current="/admin/analytics" query={query} />
      <Filters fields={periodFields(true)} values={{ range: DEFAULT_RANGE, ...query }} problem={problem} />
      <Panel title="Sales" description="By the day Paystack confirmed the payment." flush>
        <Figures className="rounded-none border-x-0 border-b-0">
          <Figure label="Revenue" {...figure("revenue", formatPrice)} note="Pieces and delivery" />
          <Figure
            label="Refunds"
            {...figure("refunds", formatPrice)}
            judge={false}
            note="Confirmed in this period"
          />
          <Figure label="Net revenue" {...figure("net", formatPrice)} note="Revenue without refunds" />
          <Figure label="Average order value" {...figure("averageOrder", formatPrice)} />
          <Figure label="Pieces at list price" {...figure("gross", formatPrice)} />
          <Figure label="Sale discounts" {...figure("discounts", formatPrice)} judge={false} />
          <Figure label="Delivery fees" {...figure("delivery", formatPrice)} judge={false} />
          <Figure label="Products sold" {...figure("units")} />
        </Figures>
      </Panel>
      <Panel title="Revenue over time">
        <TrendChart name="Revenue" {...trendOf(report, "revenue")} />
      </Panel>
      <Panel title="Orders" description="By the day the order was placed." flush>
        <Figures className="rounded-none border-x-0 border-b-0">
          <Figure label="Placed" {...figure("placed")} />
          <Figure label="Of those, paid" {...figure("placedAndPaid")} />
          <Figure label="Awaiting payment" {...figure("awaitingPayment")} judge={false} />
          <Figure label="Pending" {...figure("pending")} judge={false} note="Not sent yet, not cancelled" />
          <Figure label="Sent or delivered" {...figure("fulfilled")} />
          <Figure label="Cancelled" {...figure("cancelled")} judge={false} />
          <Figure label="Completed" {...figure("completed")} note="Delivered in this period" />
          <Figure label="Orders refunded" {...figure("refundedOrders")} judge={false} />
        </Figures>
      </Panel>
      <Panel title="Orders over time">
        <TrendChart name="Orders placed" {...trendOf(report, "placed")} />
      </Panel>
    </>
  );
}
