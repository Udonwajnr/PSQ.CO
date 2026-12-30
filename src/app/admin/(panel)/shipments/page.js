import Link from "next/link";
import { shipmentStatus, withoutPage } from "@/config/admin-labels";
import { formatDate, formatDateTime } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import {
  countShipments,
  listShipments,
  listShipmentsSchema,
  SHIPMENT_STATUSES,
} from "@/server/modules/orders";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { LinkTabs } from "@/components/admin/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Shipments" };

const FIELDS = [
  { name: "q", label: "Search", type: "search", placeholder: "Tracking number, order or customer" },
];

export default async function ShipmentsPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/shipments", "orders.read");
  const { query, problem } = await readPageQuery(listShipmentsSchema, searchParams);
  const [{ items, pagination }, counts] = await Promise.all([
    listShipments(actor, query),
    countShipments(actor),
  ]);
  const { status, attention } = query;
  const keep = { ...(status ? { status } : {}), ...(attention ? { attention } : {}) };
  return (
    <>
      <PageHeader
        title="Shipments"
        description="Every parcel. Make one from a paid order that is being prepared."
      />
      <LinkTabs
        label="Parcels by status"
        tabs={[
          { name: "All", href: "/admin/shipments", current: !status && !attention },
          {
            name: "Late, failed or returned",
            href: "/admin/shipments?attention=true",
            count: counts.attention,
            current: attention === "true",
          },
          ...SHIPMENT_STATUSES.map((id) => ({
            name: shipmentStatus[id].label,
            href: `/admin/shipments?status=${id}`,
            count: counts[id],
            current: status === id,
          })),
        ]}
      />
      <Filters fields={FIELDS} values={withoutPage(query)} keep={keep} problem={problem} />
      {items.length === 0 ? (
        <NothingHere title="No parcels here">Try another status, or clear the search.</NothingHere>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Carrier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expected</TableHead>
                <TableHead>Left the store</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((parcel) => (
                <TableRow key={parcel.id}>
                  <TableCell>
                    <Link
                      href={`/admin/orders/${parcel.order.id}`}
                      className="inline-flex min-h-8 items-center font-medium underline-offset-4 hover:underline"
                    >
                      {parcel.order.number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="block">{parcel.customer}</span>
                    <span className="block text-xs text-muted-foreground">{parcel.place}</span>
                  </TableCell>
                  <TableCell>
                    <span className="block">{parcel.carrier}</span>
                    <span className="block text-xs text-muted-foreground">
                      {parcel.trackingNumber || "No tracking number"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex gap-1.5">
                      <StatusBadge state={shipmentStatus[parcel.status]} />
                      {parcel.late ? <StatusBadge state={{ label: "Late", tone: "bad" }} /> : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    {parcel.estimatedDelivery ? formatDate(parcel.estimatedDelivery) : "No date"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {parcel.dispatchedAt ? formatDateTime(parcel.dispatchedAt) : "Not yet"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager path="/admin/shipments" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
