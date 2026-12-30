import { notFound } from "next/navigation";
import { stockLevel } from "@/config/admin-labels";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { getItem, listMovements, listMovementsSchema } from "@/server/modules/inventory";
import { Figure, Figures } from "@/components/admin/figure";
import { Movements } from "@/components/admin/inventory/movements";
import { StockActions } from "@/components/admin/inventory/stock-actions";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { Panel } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";

export const metadata = { title: "Stock item" };

export default async function StockItemPage({ params, searchParams }) {
  const { id } = await params;
  const { actor } = await requireStaffPage(`/admin/inventory/${id}`, "inventory.read");
  // The ID is checked by the same schema as in the API.
  if (!listMovementsSchema.safeParse({ item: id }).success) notFound();
  const { query } = await readPageQuery(listMovementsSchema, searchParams);
  const mayReadHistory = actor.permissions.includes("inventory.history.read");
  const [item, history] = await Promise.all([
    getItem(actor, id).catch((error) => {
      if (error.status === 404) notFound();
      throw error;
    }),
    mayReadHistory ? listMovements(actor, { page: query.page, item: id }) : null,
  ]);
  return (
    <>
      <PageHeader
        trail={[{ label: "Inventory", href: "/admin/inventory" }]}
        title={[item.name, item.variantName].filter(Boolean).join(", ")}
        description={item.sku}
        badges={<StatusBadge state={stockLevel[item.level]} />}
        actions={<StockActions item={item} permissions={actor.permissions} />}
      />
      <Figures>
        <Figure label="For sale" value={item.available} />
        <Figure label="Set aside for orders" value={item.reserved} />
        <Figure label="In the store" value={item.onHand} />
        <Figure label="Low at or below" value={item.reorderThreshold} />
      </Figures>
      {history ? (
        <Panel title="History" description="Every change, and why. It can’t be edited." flush>
          <div className="border-t">
            <Movements items={history.items} mayOpenOrders={actor.permissions.includes("orders.read")} />
          </div>
        </Panel>
      ) : null}
      {history ? <Pager path={`/admin/inventory/${id}`} pagination={history.pagination} /> : null}
    </>
  );
}
