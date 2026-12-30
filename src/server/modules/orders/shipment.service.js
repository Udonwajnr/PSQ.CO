import "server-only";
import { FINISHED } from "@/config/shipment-status";
import { dayOf } from "@/lib/dates";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { plain } from "@/server/db/plain";
import { uniqueViolation } from "@/server/db/errors";
import { conflict, notFoundError, unauthenticated, validationError } from "@/server/errors/app-error";
import { findProvider, listProviders, WebhookRefused } from "@/server/integrations/shipping";
import { logger } from "@/server/logging/logger";
import { queueNotification } from "@/server/modules/notifications";
import { readyForWork } from "./order.rules";
import { byStaff, lockOrder, logEvent } from "./order.state";
import { moveByProvider, moveByStaff, recordCreation } from "./shipment.state";
import { toStaffParcel } from "./order.view";
import { change } from "./staff.service";

const PAGE_SIZE = 25;
const MINUTE = 60 * 1000;
const missing = () => notFoundError("There is no such parcel.");
const orderOf = async (id) =>
  (await getDatabase().shipment.findUnique({ where: { id }, select: { orderId: true } }))?.orderId;

const today = () => new Date(`${dayOf(Date.now())}T00:00:00Z`);
const NEEDS_ATTENTION = () => ({
  OR: [
    { status: "DELIVERY_FAILED" },
    { status: { notIn: FINISHED }, estimatedDelivery: { lt: today() } },
    // Came back, and nothing was sent again.
    {
      status: "RETURNED_TO_SENDER",
      order: {
        status: "SHIPPED",
        shipments: { none: { status: { notIn: ["RETURNED_TO_SENDER", "CANCELLED"] } } },
      },
    },
  ],
});

function requireProvider(id) {
  const provider = findProvider(id);
  if (provider) return provider;
  throw validationError(undefined, {
    details: [{ field: "provider", message: "This courier isn’t connected." }],
  });
}

const sameNumber = (error) => {
  if (!uniqueViolation(error)) throw error;
  throw conflict(
    "Another parcel of this carrier has that tracking number, or this order has an open parcel.",
  );
};

const toData = ({ estimatedDelivery, ...rest }) => ({
  ...rest,
  estimatedDelivery: estimatedDelivery ? new Date(`${estimatedDelivery}T00:00:00Z`) : null,
  nextSyncAt: rest.trackingNumber && findProvider(rest.provider)?.fetchUpdates ? new Date() : null,
  syncFailures: 0,
});

/**
 * One parcel with everything in the order. Allowed from the moment staff prepare it, and again when
 * the last parcel came back. It does not leave until staff or the courier say so.
 */
export async function createShipment(actor, orderId, input) {
  requireProvider(input.provider);
  return change(actor, "orders.fulfil", orderId, async (tx, order, by) => {
    const again = order.status === "SHIPPED";
    if (!again && !["PROCESSING", "READY_FOR_SHIPMENT"].includes(order.status)) {
      throw conflict("Start preparing this order before you make its parcel.");
    }
    if (!again && !readyForWork(order)) {
      throw conflict("This order isn’t paid, or its stock isn’t set aside.");
    }
    if (order.paymentStatus !== "PAID") throw conflict("This order isn’t paid, so it can’t be sent.");
    if (order.shipments.some(({ status }) => !["CANCELLED", "RETURNED_TO_SENDER"].includes(status))) {
      throw conflict("This order already has a parcel.");
    }
    const shipment = await tx.shipment.create({ data: { orderId, ...toData(input) } });
    await recordCreation(tx, shipment, { source: "STAFF", actor });
    await logEvent(tx, order, "SHIPMENT", `Parcel made for ${shipment.carrier}`, by);
  }).catch(sameNumber);
}

async function withShipment(actor, id, work) {
  requirePermission(actor, "orders.fulfil");
  const orderId = await orderOf(id);
  if (!orderId) throw missing();
  return change(actor, "orders.fulfil", orderId, (tx, order, by) =>
    work(
      tx,
      order,
      order.shipments.find((shipment) => shipment.id === id),
      by,
    ),
  );
}

/** Corrects the details. The status stays, and so does everything about the order. */
export async function updateShipment(actor, id, input) {
  requireProvider(input.provider);
  return withShipment(actor, id, async (tx, order, shipment, by) => {
    if (FINISHED.includes(shipment.status)) throw conflict("This parcel is finished.");
    await tx.shipment.update({ where: { id }, data: toData(input) });
    await logEvent(tx, order, "SHIPMENT", "Parcel details changed", by);
    const isNew = input.trackingNumber && input.trackingNumber !== shipment.trackingNumber;
    if (isNew && shipment.dispatchedAt) {
      const key = `${id}:${input.trackingNumber}`;
      await queueNotification(tx, { orderId: order.id, shipmentId: id, kind: "TRACKING_ADDED", key });
    }
  }).catch(sameNumber);
}

export const moveShipment = (actor, id, { to, note }) =>
  withShipment(actor, id, (tx, order, shipment) =>
    moveByStaff(tx, order, shipment, to, { actor, by: byStaff(actor), note }),
  );

/* Lists. */

export async function listShipments(actor, { q, status, attention, page = 1 } = {}) {
  requirePermission(actor, "orders.read");
  const contains = q?.replace(/[\\%_]/g, "\\$&");
  const where = {
    AND: [
      status ? { status } : {},
      attention ? NEEDS_ATTENTION() : {},
      contains
        ? {
            OR: [
              { trackingNumber: { contains, mode: "insensitive" } },
              { order: { searchText: { contains: contains.toLowerCase() } } },
            ],
          }
        : {},
    ],
  };
  const [rows, total] = await Promise.all([
    getDatabase().shipment.findMany({
      where,
      include: {
        order: { select: { id: true, number: true, firstName: true, lastName: true, address: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getDatabase().shipment.count({ where }),
  ]);
  return {
    items: rows.map((row) => {
      const { order, ...shipment } = plain(row);
      const { events: _events, next: _next, ...view } = toStaffParcel({ ...shipment, events: [] });
      return {
        ...view,
        late:
          !FINISHED.includes(view.status) &&
          view.estimatedDelivery !== null &&
          view.estimatedDelivery < dayOf(Date.now()),
        order: { id: order.id, number: order.number },
        customer: `${order.firstName} ${order.lastName}`,
        place: [order.address.city, order.address.state].filter(Boolean).join(", "),
      };
    }),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}

export async function countShipments(actor) {
  requirePermission(actor, "orders.read");
  const [rows, attention] = await Promise.all([
    getDatabase().shipment.groupBy({ by: ["status"], _count: true }),
    getDatabase().shipment.count({ where: NEEDS_ATTENTION() }),
  ]);
  return { ...Object.fromEntries(rows.map(({ status, _count }) => [status, _count])), attention };
}

/** Names used before, so staff do not have to spell a carrier twice. */
export async function listCarriers(actor) {
  requirePermission(actor, "orders.read");
  const rows = await getDatabase().shipment.groupBy({
    by: ["carrier"],
    _count: true,
    orderBy: { _count: { carrier: "desc" } },
    take: 20,
  });
  return { carriers: rows.map(({ carrier }) => carrier), providers: listProviders() };
}

/* News from couriers. */

/** Returns "applied", "late", "known" or "unknown" for each update. */
async function applyUpdates(provider, updates) {
  const results = [];
  for (const update of updates) {
    if (!update.status) {
      logger.warn("Courier status without a meaning here", {
        provider: provider.id,
        externalStatus: String(update.externalStatus).slice(0, 80),
      });
      results.push("unknown");
      continue;
    }
    const found = await getDatabase().shipment.findFirst({
      where: { provider: provider.id, trackingNumber: update.trackingNumber },
      orderBy: { createdAt: "desc" },
      select: { id: true, orderId: true },
    });
    if (!found) {
      logger.warn("News about a parcel that isn’t ours", { provider: provider.id });
      results.push("unknown");
      continue;
    }
    results.push(
      await runInTransaction(async (tx) => {
        const order = await lockOrder(tx, found.orderId);
        const shipment = order.shipments.find(({ id }) => id === found.id);
        return moveByProvider(tx, order, shipment, update, provider.name);
      }),
    );
  }
  return results;
}

/** Nothing is read from the message before the provider's own code has checked where it came from. */
export async function receiveShippingWebhook(providerId, message) {
  const provider = findProvider(providerId);
  if (!provider?.readWebhook) throw notFoundError();
  let updates;
  try {
    updates = await provider.readWebhook(message);
  } catch (error) {
    if (!(error instanceof WebhookRefused)) throw error;
    logger.warn("Shipping webhook refused", { provider: providerId });
    throw unauthenticated("This message isn’t signed correctly.");
  }
  const results = await applyUpdates(provider, updates);
  return { received: results.length };
}

/** For the scheduled job. A courier that does not answer is asked less and less often. */
export async function syncShipments({ limit = 50 } = {}) {
  const rows = await getDatabase().shipment.findMany({
    where: { nextSyncAt: { lte: new Date() }, status: { notIn: FINISHED } },
    orderBy: { nextSyncAt: "asc" },
    take: limit,
  });
  let asked = 0;
  for (const shipment of rows) {
    const provider = findProvider(shipment.provider);
    if (!provider?.fetchUpdates) continue;
    asked += 1;
    let failures = 0;
    try {
      await applyUpdates(provider, await provider.fetchUpdates({ trackingNumber: shipment.trackingNumber }));
    } catch (error) {
      failures = shipment.syncFailures + 1;
      logger.warn("Courier could not be asked", { provider: provider.id, failures, error });
    }
    const wait = failures ? Math.min(15 * 2 ** failures, 12 * 60) : 30;
    // Not when it was finished by the very news that came in.
    await getDatabase().shipment.updateMany({
      where: { id: shipment.id, status: { notIn: FINISHED } },
      data: { syncFailures: failures, nextSyncAt: new Date(Date.now() + wait * MINUTE) },
    });
  }
  return asked;
}
