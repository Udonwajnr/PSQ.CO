import "server-only";
import { FINISHED, LEFT_THE_STORE, NEXT_FOR_STAFF, providerCanMove } from "@/config/shipment-status";
import { conflict } from "@/server/errors/app-error";
import { signature } from "@/server/modules/audit";
import { queueNotification } from "@/server/modules/notifications";
import { closeExceptions, orderDelivered, orderLeft, raiseException } from "./order.state";

/*
 * The only code that changes a parcel's status. It runs in the caller's transaction, on an order that
 * lockOrder() returned, so parcel, order, stock, history and message change together or not at all.
 * Nothing here touches the payment.
 */

const NOTICES = {
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  DELIVERY_FAILED: "DELIVERY_FAILED",
};
const hasLeft = (status) => LEFT_THE_STORE.includes(status);

async function record(tx, shipment, change) {
  return tx.shipmentEvent.create({ data: { shipmentId: shipment.id, ...change } });
}

/** `news` is `{ source, actor, note, occurredAt, eventKey, externalStatus }`. */
async function signed(tx, { source, actor = null, providerName, note = "", ...news }) {
  const who =
    source === "STAFF"
      ? await signature(tx, actor)
      : { actorId: null, actorName: source === "PROVIDER" ? providerName : "System" };
  return { source, ...who, note, occurredAt: new Date(), ...news };
}

export async function recordCreation(tx, shipment, by) {
  await record(tx, shipment, { from: null, to: shipment.status, ...(await signed(tx, by)) });
}

/** One step, by staff. Refuses anything that is not a next step. */
export async function moveByStaff(tx, order, shipment, to, { actor, by, note }) {
  if (!NEXT_FOR_STAFF[shipment.status].includes(to)) {
    throw conflict("The parcel is not at that step any more. Refresh to see where it is.");
  }
  await apply(tx, order, shipment, to, { by, news: await signed(tx, { source: "STAFF", actor, note }) });
}

/**
 * News from a courier: possibly repeated, late or in the wrong order. Returns "applied", "late" (kept
 * in the history, changes nothing) or "known". `order` and `shipment` are locked, so two copies of the
 * same news come one after the other.
 */
export async function moveByProvider(tx, order, shipment, update, providerName) {
  const { eventKey, status: to, externalStatus, occurredAt, note = "" } = update;
  const known = await tx.shipmentEvent.findUnique({
    where: { shipmentId_eventKey: { shipmentId: shipment.id, eventKey } },
    select: { id: true },
  });
  if (known || to === shipment.status) return "known";
  const news = await signed(tx, {
    source: "PROVIDER",
    providerName,
    note,
    occurredAt,
    eventKey,
    externalStatus,
  });
  const newest = await tx.shipmentEvent.findFirst({
    where: { shipmentId: shipment.id, applied: true, source: "PROVIDER" },
    orderBy: { occurredAt: "desc" },
    select: { occurredAt: true },
  });
  // A parcel that is not packed according to us cannot have left. Staff must look at that.
  const possible = !hasLeft(to) || ["READY_FOR_SHIPMENT", "SHIPPED"].includes(order.status);
  if ((newest && occurredAt < newest.occurredAt) || !providerCanMove(shipment.status, to) || !possible) {
    await record(tx, shipment, { from: shipment.status, to, applied: false, ...news });
    return "late";
  }
  await apply(tx, order, shipment, to, { news });
  return "applied";
}

async function apply(tx, order, shipment, to, { by, news }) {
  const from = shipment.status;
  const at = news.occurredAt;
  const leaves = hasLeft(to) && !hasLeft(from);
  // The order first: it refuses when it is not paid, not packed or cancelled.
  if (leaves) await orderLeft(tx, order, { by, carrier: shipment.carrier });
  if (to === "DELIVERED") await orderDelivered(tx, order, { by, at });

  const data = {
    status: to,
    ...(hasLeft(to) && !shipment.dispatchedAt ? { dispatchedAt: at } : {}),
    ...(to === "DELIVERED" ? { deliveredAt: at } : {}),
    ...(FINISHED.includes(to) ? { nextSyncAt: null } : {}),
  };
  await tx.shipment.update({ where: { id: shipment.id }, data });
  Object.assign(shipment, data);
  const event = await record(tx, shipment, { from, to, ...news });

  if (to === "DELIVERY_FAILED") {
    await raiseException(tx, order, "DELIVERY_FAILED", shipment.trackingNumber || shipment.carrier);
  } else if (from === "DELIVERY_FAILED") {
    await closeExceptions(tx, order, ["DELIVERY_FAILED"], "The parcel moved on");
  }
  if (to === "RETURNED_TO_SENDER") {
    await raiseException(tx, order, "PARCEL_RETURNED", shipment.trackingNumber || shipment.carrier);
  }
  // Straight to "out for delivery" is one message, not two.
  const kind = NOTICES[to] ?? (leaves && to !== "RETURNED_TO_SENDER" ? "SHIPPED" : null);
  if (kind) {
    await queueNotification(tx, { orderId: order.id, shipmentId: shipment.id, kind, key: event.id });
  }
}
