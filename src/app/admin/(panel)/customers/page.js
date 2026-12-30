import Link from "next/link";
import { withoutPage } from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { formatDate } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { listCustomers, listCustomersSchema } from "@/server/modules/customers";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Customers" };

const FIELDS = [{ name: "q", label: "Search", type: "search", placeholder: "Name or email" }];

export default async function CustomersPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/customers", "customers.read");
  const { query, problem } = await readPageQuery(listCustomersSchema, searchParams);
  const { items, pagination } = await listCustomers(actor, query);
  const showSpent = actor.permissions.includes("analytics.read");
  const showOrders = actor.permissions.includes("orders.read");
  return (
    <>
      <PageHeader
        title="Customers"
        description="People with an account. Those who ordered without one are only in Orders."
      />
      <Filters fields={FIELDS} values={withoutPage(query)} problem={problem} />
      {items.length === 0 ? (
        <NothingHere title="No customers found">
          {query.q ? "Try another name or email." : "Nobody has made an account yet."}
        </NothingHere>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Customer</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Paid orders</TableHead>
                {showSpent ? <TableHead className="text-right">Spent</TableHead> : null}
                <TableHead className="pr-4">Last order</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((person) => (
                <TableRow key={person.id}>
                  <TableCell className="pl-4">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {person.name}
                      {person.status === "suspended" ? (
                        <StatusBadge state={{ label: "Suspended", tone: "bad" }} />
                      ) : null}
                      {person.emailVerified ? null : (
                        <StatusBadge state={{ label: "Email not confirmed", tone: "neutral" }} />
                      )}
                    </span>
                    <span className="block text-xs text-muted-foreground">{person.email}</span>
                  </TableCell>
                  <TableCell>{formatDate(person.createdAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {showOrders && person.orders > 0 ? (
                      <Link
                        href={`/admin/orders?${new URLSearchParams({ q: person.email })}`}
                        className="underline underline-offset-4"
                      >
                        {person.orders}
                        <span className="sr-only"> orders of {person.name}</span>
                      </Link>
                    ) : (
                      person.orders
                    )}
                  </TableCell>
                  {showSpent ? (
                    <TableCell className="text-right tabular-nums">{formatPrice(person.spent)}</TableCell>
                  ) : null}
                  <TableCell className="pr-4">
                    {person.lastOrderAt ? formatDate(person.lastOrderAt) : "None"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager path="/admin/customers" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
