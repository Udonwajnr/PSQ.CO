import "server-only";
import { signature } from "@/server/modules/audit";

/** Part of cancelling an order: a parcel that is still in the store stays there. Nobody is told twice. */
export async function cancelOpenParcel(tx, orderId, by) {
  const shipment = await tx.shipment.findFirst({
    where: { orderId, status: { in: ["PENDING", "READY_FOR_PICKUP"] } },
  });
  if (!shipment) return;
  const staff = by.kind === "STAFF";
  await tx.shipment.update({ where: { id: shipment.id }, data: { status: "CANCELLED", nextSyncAt: null } });
  await tx.shipmentEvent.create({
    data: {
      shipmentId: shipment.id,
      from: shipment.status,
      to: "CANCELLED",
      source: staff ? "STAFF" : "SYSTEM",
      ...(await signature(tx, staff ? by.actor : null)),
      note: "The order was cancelled",
      occurredAt: new Date(),
    },
  });
}
