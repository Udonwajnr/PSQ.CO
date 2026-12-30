import { movementType, options, withoutPage } from "@/config/admin-labels";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { listMovements, listMovementsSchema } from "@/server/modules/inventory";
import { Filters } from "@/components/admin/filters";
import { Movements } from "@/components/admin/inventory/movements";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";

export const metadata = { title: "Stock history" };

const FIELDS = [
  {
    name: "type",
    label: "What happened",
    type: "select",
    options: [{ value: "", label: "Anything" }, ...options(movementType)],
  },
];

export default async function StockHistoryPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/inventory/history", "inventory.history.read");
  const { query, problem } = await readPageQuery(listMovementsSchema, searchParams);
  const { items, pagination } = await listMovements(actor, query);
  return (
    <>
      <PageHeader
        trail={[{ label: "Inventory", href: "/admin/inventory" }]}
        title="Stock history"
        description="Every change to every figure, and why. It can’t be edited."
      />
      <Filters fields={FIELDS} values={withoutPage(query)} problem={problem} />
      {items.length === 0 ? (
        <NothingHere title="No changes here">Choose something else that happened.</NothingHere>
      ) : (
        <div className="rounded-lg border">
          <Movements items={items} showItem mayOpenOrders={actor.permissions.includes("orders.read")} />
        </div>
      )}
      <Pager path="/admin/inventory/history" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
