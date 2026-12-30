import { withoutPage } from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { formatDate } from "@/lib/dates";
import { DEFAULT_RANGE } from "@/lib/periods";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { customerSales, customerSalesSchema } from "@/server/modules/analytics";
import { describeDays, periodFields } from "@/components/admin/analytics/period";
import { AnalyticsTabs } from "@/components/admin/analytics/tabs";
import { Figure, Figures } from "@/components/admin/figure";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { Panel } from "@/components/admin/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Customer analytics" };

export default async function CustomerSalesPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/analytics/customers", "analytics.read");
  const { query, problem } = await readPageQuery(customerSalesSchema, searchParams);
  const { figures, lifetime, top, period } = await customerSales(actor, query);
  const figure = (name) => ({ value: String(figures[name].value), change: figures[name] });
  return (
    <>
      <PageHeader
        title="Analytics"
        description={`${describeDays(period)}, compared with ${describeDays(period.previous)}. Lagos time.`}
      />
      <AnalyticsTabs current="/admin/analytics/customers" query={query} />
      <Filters
        fields={periodFields(false)}
        values={{ range: DEFAULT_RANGE, ...withoutPage(query) }}
        problem={problem}
      />
      <div className="grid gap-2">
        <Figures>
          <Figure label="People who bought" {...figure("buyers")} />
          <Figure label="For the first time" {...figure("firstTime")} />
          <Figure label="Again" {...figure("returning")} />
          <Figure label="Orders per person" {...figure("ordersPerBuyer")} />
          <Figure label="New accounts" {...figure("newAccounts")} />
          <Figure label="Buyers so far" value={String(lifetime.buyers)} note="Since the store opened" />
          <Figure
            label="Spent per buyer"
            value={formatPrice(lifetime.spentPerBuyer)}
            note="Since the store opened, without refunded orders"
          />
          <Figure
            label="Orders per buyer"
            value={String(lifetime.ordersPerBuyer)}
            note="Since the store opened"
          />
        </Figures>
        <p className="text-sm text-muted-foreground">
          A person is an email address, because most people buy without an account.
        </p>
      </div>
      {top ? (
        <Panel title="Who spent the most" description="In this period, without refunded orders." flush>
          {top.items.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">Nobody bought in this period.</p>
          ) : (
            <Table className="border-t">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Customer</TableHead>
                  <TableHead className="text-right">Spent</TableHead>
                  <TableHead className="text-right">Paid orders</TableHead>
                  <TableHead className="pr-4">Last order</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {top.items.map((person) => (
                  <TableRow key={person.email}>
                    <TableCell className="pl-4">
                      <span className="block font-medium">{person.name}</span>
                      <span className="block text-xs text-muted-foreground">{person.email}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatPrice(person.spent)}</TableCell>
                    <TableCell className="text-right tabular-nums">{person.orders}</TableCell>
                    <TableCell className="pr-4">{formatDate(person.lastOrderAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      ) : null}
      {top ? (
        <Pager path="/admin/analytics/customers" pagination={top.pagination} query={withoutPage(query)} />
      ) : null}
    </>
  );
}
