import { LEFT_THE_STORE, NEXT_FOR_STAFF } from "@/config/shipment-status";
import { plain } from "@/server/db/plain";
import { toNotification } from "@/server/modules/notifications";
import { canAskToCancel, canCancelFreely, canPay, canReturn, returnable, TRANSITIONS } from "./order.rules";

const iso = (date) => date?.toISOString() ?? null;

const toItem = (item) => ({
  id: item.id,
  name: item.name,
  variantName: item.variantName,
  image: item.image,
  slug: item.product?.status === "published" ? item.product.slug : null,
  quantity: item.quantity,
  unitPrice: item.unitPrice,
  listPrice: item.listPrice,
  lineTotal: item.lineTotal,
});

const toShipment = (shipment) => ({
  id: shipment.id,
  status: shipment.status,
  carrier: shipment.carrier,
  trackingNumber: shipment.trackingNumber,
  trackingUrl: shipment.trackingUrl,
  dispatchedAt: iso(shipment.dispatchedAt),
  estimatedDelivery: shipment.estimatedDelivery?.toISOString().slice(0, 10) ?? null,
  deliveredAt: iso(shipment.deliveredAt),
});

/** A parcel that never left is the store's own business. */
const toCustomerParcel = ({ events, ...shipment }) => ({
  ...toShipment(shipment),
  history: events
    .filter(({ applied, to }) => applied && LEFT_THE_STORE.includes(to))
    .map(({ to, occurredAt }) => ({ status: to, at: iso(occurredAt) })),
});

export const toStaffParcel = ({ events, ...shipment }) => ({
  ...toShipment(shipment),
  provider: shipment.provider,
  cost: shipment.cost,
  next: NEXT_FOR_STAFF[shipment.status],
  syncFailures: shipment.syncFailures,
  createdAt: iso(shipment.createdAt),
  events: events.map((event) => ({
    id: event.id,
    from: event.from,
    to: event.to,
    applied: event.applied,
    source: event.source,
    actorName: event.actorName,
    note: event.note,
    externalStatus: event.externalStatus,
    at: iso(event.occurredAt),
  })),
});

const amounts = (order) => ({
  currency: order.currency,
  subtotal: order.subtotal,
  shippingFee: order.shippingFee,
  total: order.total,
});

export const toSummary = (record) => {
  const order = plain(record);
  return {
    number: order.number,
    status: order.status,
    paymentStatus: order.paymentStatus,
    total: order.total,
    currency: order.currency,
    itemCount: order.items.reduce((total, { quantity }) => total + quantity, 0),
    images: order.items.flatMap(({ image }) => image ?? []).slice(0, 3),
    placedAt: iso(order.createdAt),
  };
};

const starred = (text, shown) => `${text.slice(0, shown)}${"•".repeat(Math.max(text.length - shown, 3))}`;

/**
 * For the private link. Links get forwarded, so it shows enough to recognise the order and not where
 * someone lives or how to reach them. The account shows everything.
 */
export function hideDetails(order) {
  const { firstName, lastName, email, phone } = order.contact;
  const { city, state, country } = order.address;
  const [name, domain] = email.split("@");
  return {
    ...order,
    contact: {
      firstName,
      lastName: `${lastName.slice(0, 1)}.`,
      email: `${starred(name, 2)}@${domain}`,
      phone: `•••• ${phone.slice(-3)}`,
    },
    address: { city, state, country },
  };
}

/**
 * What the customer sees. Written out field by field: notes, exceptions, stock and the names of staff
 * can never slip in.
 */
export function toCustomerOrder(record) {
  const order = plain(record);
  return {
    number: order.number,
    status: order.status,
    paymentStatus: order.paymentStatus,
    refundStatus: order.refundStatus,
    ...amounts(order),
    contact: { firstName: order.firstName, lastName: order.lastName, email: order.email, phone: order.phone },
    address: order.address,
    delivery: { name: order.deliveryName, estimate: order.deliveryEstimate },
    items: order.items.map((item) => ({
      ...toItem(item),
      returnable: canReturn(order) ? returnable(item) : 0,
      returns: item.returns.map(({ id, quantity, status, createdAt }) => ({
        id,
        quantity,
        status,
        createdAt: iso(createdAt),
      })),
    })),
    parcels: order.shipments.filter(({ dispatchedAt }) => dispatchedAt !== null).map(toCustomerParcel),
    history: order.events
      .filter(({ kind }) => kind === "STATUS")
      .map(({ to, createdAt }) => ({ status: to, at: iso(createdAt) })),
    placedAt: iso(order.createdAt),
    payBefore: iso(order.payBefore),
    paidAt: iso(order.paidAt),
    canPay: canPay(order),
    canCancel: canCancelFreely(order),
    canAskToCancel: canAskToCancel(order),
    cancelRequestedAt: iso(order.cancelRequestedAt),
  };
}

export const toStaffRow = (record) => {
  const order = plain(record);
  return {
    id: order.id,
    number: order.number,
    customer: `${order.firstName} ${order.lastName}`,
    email: order.email,
    status: order.status,
    paymentStatus: order.paymentStatus,
    stockStatus: order.stockStatus,
    refundStatus: order.refundStatus,
    total: order.total,
    currency: order.currency,
    itemCount: order.items.reduce((total, { quantity }) => total + quantity, 0),
    needsAttention:
      order.exceptions.length > 0 ||
      order.refundStatus === "REQUIRED" ||
      (order.cancelRequestedAt !== null && order.status !== "CANCELLED"),
    placedAt: iso(order.createdAt),
  };
};

const toPayment = (payment) => ({
  id: payment.id,
  provider: payment.provider,
  reference: payment.reference,
  amount: payment.amount,
  currency: payment.currency,
  status: payment.status,
  channel: payment.channel,
  failureReason: payment.failureReason,
  applied: payment.appliedAt !== null,
  startedAt: iso(payment.createdAt),
  lastCheckedAt: iso(payment.lastCheckedAt),
  verifiedAt: iso(payment.verifiedAt),
});

/** For staff with orders.read. */
export function toStaffOrder(record) {
  // Paystack's own IDs do not fit an ordinary number, and nobody needs them here.
  const order = plain({ ...record, payments: record.payments.map(({ providerId: _id, ...rest }) => rest) });
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    paymentStatus: order.paymentStatus,
    stockStatus: order.stockStatus,
    refundStatus: order.refundStatus,
    ...amounts(order),
    contact: { firstName: order.firstName, lastName: order.lastName, email: order.email, phone: order.phone },
    hasAccount: order.userId !== null,
    address: order.address,
    delivery: { name: order.deliveryName, estimate: order.deliveryEstimate },
    items: order.items.map((item) => ({ ...toItem(item), sku: item.sku })),
    returns: order.items.flatMap((item) =>
      item.returns.map((request) => ({ ...toStaffReturn(request), name: item.name, sku: item.sku })),
    ),
    payments: order.payments.map(toPayment),
    shipments: order.shipments.map(toStaffParcel),
    notifications: order.notifications.map(toNotification),
    events: order.events.map(({ id, kind, from, to, note, actorKind, actorName, createdAt }) => ({
      id,
      kind,
      from,
      to,
      note,
      actorKind,
      actorName,
      at: iso(createdAt),
    })),
    notes: order.notes.map(({ id, authorName, body, createdAt }) => ({
      id,
      authorName,
      body,
      at: iso(createdAt),
    })),
    exceptions: order.exceptions.map((item) => ({
      id: item.id,
      type: item.type,
      detail: item.detail,
      createdAt: iso(item.createdAt),
      resolvedAt: iso(item.resolvedAt),
      resolvedByName: item.resolvedByName,
      resolution: item.resolution,
    })),
    movements: order.movements.map((move) => ({
      id: move.id,
      type: move.type,
      quantity: move.quantity,
      sku: move.item.sku,
      actorName: move.actorName,
      at: iso(move.createdAt),
    })),
    next: TRANSITIONS[order.status],
    cancelReason: order.cancelReason,
    cancelRequest: order.cancelRequestedAt
      ? { reason: order.cancelRequest, at: iso(order.cancelRequestedAt) }
      : null,
    placedAt: iso(order.createdAt),
    payBefore: iso(order.payBefore),
    paidAt: iso(order.paidAt),
  };
}

export const toStaffReturn = (request) => ({
  id: request.id,
  quantity: request.quantity,
  reason: request.reason,
  status: request.status,
  inspection: request.inspection,
  restocked: request.restocked,
  staffNote: request.staffNote,
  handledByName: request.handledByName,
  createdAt: iso(request.createdAt),
});
