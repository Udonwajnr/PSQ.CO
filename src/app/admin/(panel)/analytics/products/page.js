import { withoutPage } from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { DEFAULT_RANGE } from "@/lib/periods";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { productSales, productSalesSchema } from "@/server/modules/analytics";
import { describeDays, periodFields } from "@/components/admin/analytics/period";
import { AnalyticsTabs } from "@/components/admin/analytics/tabs";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { Thumb } from "@/components/admin/thumb";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Product analytics" };

const FIELDS = [
  ...periodFields(false),
  {
    name: "by",
    label: "Group by",
    type: "select",
    options: [
      { value: "", label: "Product" },
      { value: "variant", label: "Variant" },
      { value: "category", label: "Category" },
    ],
  },
  {
    name: "sort",
    label: "Order by",
    type: "select",
    options: [
      { value: "", label: "Highest revenue" },
      { value: "units", label: "Most sold" },
      { value: "least", label: "Least sold" },
    ],
  },
];

const changeText = ({ direction, percent, before }) =>
  direction === "same"
    ? "Same"
    : percent === null
      ? "New, was 0"
      : `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%, was ${before}`;

export default async function ProductSalesPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/analytics/products", "analytics.read");
  const { query, problem } = await readPageQuery(productSalesSchema, searchParams);
  const { items, pagination, period } = await productSales(actor, query);
  const { by = "product" } = query;
  return (
    <>
      <PageHeader
        title="Analytics"
        description={`${describeDays(period)}, compared with ${describeDays(period.previous)}. Lagos time.`}
      />
      <AnalyticsTabs current="/admin/analytics/products" query={query} />
      <Filters fields={FIELDS} values={{ range: DEFAULT_RANGE, ...withoutPage(query) }} problem={problem} />
      {items.length === 0 ? (
        <NothingHere title="Nothing was sold">No payment was confirmed in this period.</NothingHere>
      ) : (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4 capitalize">{by}</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Sold</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="pr-4 text-right">Sold, against before</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.key}>
                    <TableCell className="pl-4">
                      <span className="flex items-center gap-3">
                        {by === "category" ? null : <Thumb url={item.image} />}
                        <span>
                          <span className="block font-medium">{item.name}</span>
                          <span className="block text-xs text-muted-foreground">{item.detail}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatPrice(item.revenue)}</TableCell>
                    <TableCell className="text-right tabular-nums">{item.units}</TableCell>
                    <TableCell className="text-right tabular-nums">{item.orders}</TableCell>
                    <TableCell className="pr-4 text-right text-muted-foreground tabular-nums">
                      {changeText(item.change)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-sm text-muted-foreground">
            Revenue here is what the pieces were sold for, without delivery. Refunds aren’t taken off.
          </p>
        </>
      )}
      <Pager path="/admin/analytics/products" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
