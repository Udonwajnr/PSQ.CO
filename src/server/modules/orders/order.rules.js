import { RETURN_WITHIN_DAYS } from "@/config/order-policy";

/** Where an order can go from each status. Anything else is refused. */
export const TRANSITIONS = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_SHIPMENT", "CANCELLED"],
  READY_FOR_SHIPMENT: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const canMove = (from, to) => TRANSITIONS[from].includes(to);

/** Work on an order needs its money and its pieces. */
export const readyForWork = (order) => order.paymentStatus === "PAID" && order.stockStatus === "RESERVED";

const now = () => Date.now();

export const canPay = (order) =>
  order.status === "PENDING_PAYMENT" && order.paidAt === null && order.payBefore.getTime() > now();

/** Before payment a customer cancels freely. Afterwards they ask, until the parcel has left. */
export const canCancelFreely = (order) => order.status === "PENDING_PAYMENT" && order.paidAt === null;
export const canAskToCancel = (order) =>
  ["CONFIRMED", "PROCESSING", "READY_FOR_SHIPMENT"].includes(order.status) &&
  order.cancelRequestedAt === null;

export const canReturn = (order) =>
  order.status === "DELIVERED" &&
  order.deliveredAt !== null &&
  order.deliveredAt.getTime() + RETURN_WITHIN_DAYS * 24 * 60 * 60 * 1000 > now();

/** How many of a line can still be sent back. Refused requests do not count. */
export const returnable = (item) =>
  item.quantity -
  item.returns
    .filter(({ status }) => status !== "REJECTED")
    .reduce((total, { quantity }) => total + quantity, 0);
