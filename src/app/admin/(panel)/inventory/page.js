import Link from "next/link";
import { stockLevel, withoutPage } from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { inventorySummary, listInventory, listInventorySchema } from "@/server/modules/inventory";
import { Figure, Figures } from "@/components/admin/figure";
import { Filters } from "@/components/admin/filters";
import { StockActions } from "@/components/admin/inventory/stock-actions";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { Thumb } from "@/components/admin/thumb";
import { LinkButton } from "@/components/shared/link-button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Inventory" };

const FIELDS = [
  { name: "q", label: "Search", type: "search", placeholder: "Product name or SKU" },
  {
    name: "level",
    label: "Level",
    type: "select",
    options: [
      { value: "", label: "Any" },
      { value: "restock", label: "Low or out" },
      { value: "low", label: "Low" },
      { value: "out", label: "Out of stock" },
      { value: "in-stock", label: "In stock" },
    ],
  },
];

export default async function InventoryPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/inventory", "inventory.read");
  const { query, problem } = await readPageQuery(listInventorySchema, searchParams);
  const [summary, { items, pagination }] = await Promise.all([
    inventorySummary(actor),
    listInventory(actor, query),
  ]);
  return (
    <>
      <PageHeader
        title="Inventory"
        description="For sale is what is in the store without the pieces set aside for orders."
        actions={
          actor.permissions.includes("inventory.history.read") ? (
            <LinkButton variant="outline" size="sm" href="/admin/inventory/history">
              Stock history
            </LinkButton>
          ) : null
        }
      />
      <Figures>
        <Figure
          label="In the store"
          value={summary.onHand}
          note={`${summary.skus} kinds of ${summary.products} products`}
        />
        <Figure
          label="For sale"
          value={summary.available}
          note={`${summary.reserved} set aside for orders`}
        />
        <Figure label="Low" value={summary.low} />
        <Figure label="Out of stock" value={summary.out} />
        {summary.value === undefined ? null : (
          <Figure
            label="Stock value at cost"
            value={formatPrice(summary.value)}
            note={
              summary.unitsWithoutCost > 0
                ? `Without ${summary.unitsWithoutCost} pieces that have no cost price`
                : null
            }
          />
        )}
      </Figures>
      <Filters fields={FIELDS} values={withoutPage(query)} problem={problem} />
      {items.length === 0 ? (
        <NothingHere title="Nothing found">Try another name or level.</NothingHere>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Piece</TableHead>
                <TableHead>Level</TableHead>
                <TableHead className="text-right">For sale</TableHead>
                <TableHead className="text-right">Set aside</TableHead>
                <TableHead className="text-right">In the store</TableHead>
                <TableHead className="text-right">Low at</TableHead>
                <TableHead className="pr-4">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="pl-4">
                    <span className="flex items-center gap-3">
                      <Thumb url={item.image} />
                      <span>
                        <Link
                          href={`/admin/inventory/${item.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {[item.name, item.variantName].filter(Boolean).join(", ")}
                        </Link>
                        <span className="block text-xs text-muted-foreground">{item.sku}</span>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge state={stockLevel[item.level]} />
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{item.available}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.reserved}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.onHand}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.reorderThreshold}</TableCell>
                  <TableCell className="pr-4">
                    <StockActions item={item} permissions={actor.permissions} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager path="/admin/inventory" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
