/** Staff wording and colour for every state. `tone`: neutral, info, good, wait or bad. */
export const orderStatus = {
  PENDING_PAYMENT: { label: "Awaiting payment", tone: "wait" },
  CONFIRMED: { label: "To prepare", tone: "info" },
  PROCESSING: { label: "Being prepared", tone: "info" },
  READY_FOR_SHIPMENT: { label: "Ready to send", tone: "info" },
  SHIPPED: { label: "Shipped", tone: "info" },
  DELIVERED: { label: "Delivered", tone: "good" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};
export const paymentStatus = {
  UNPAID: { label: "Unpaid", tone: "wait" },
  PENDING: { label: "Payment started", tone: "wait" },
  PAID: { label: "Paid", tone: "good" },
  REVERSED: { label: "Money returned", tone: "neutral" },
};
export const stockStatus = {
  NONE: { label: "Not set aside", tone: "neutral" },
  HELD: { label: "Held while paying", tone: "wait" },
  RESERVED: { label: "Set aside", tone: "good" },
  SHORT: { label: "Not enough stock", tone: "bad" },
  RELEASED: { label: "Back on sale", tone: "neutral" },
  FULFILLED: { label: "Left with the parcel", tone: "good" },
};
export const refundStatus = {
  NONE: { label: "No refund", tone: "neutral" },
  REQUIRED: { label: "Refund needed", tone: "bad" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};
export const attemptStatus = {
  PENDING: { label: "Open", tone: "wait" },
  SUCCESS: { label: "Succeeded", tone: "good" },
  FAILED: { label: "Failed", tone: "bad" },
  ABANDONED: { label: "Not finished", tone: "neutral" },
  REVERSED: { label: "Money returned", tone: "neutral" },
};
export const shipmentStatus = {
  PENDING: { label: "In the store", tone: "neutral" },
  READY_FOR_PICKUP: { label: "Ready for pickup", tone: "info" },
  PICKED_UP: { label: "Picked up", tone: "info" },
  IN_TRANSIT: { label: "In transit", tone: "info" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", tone: "info" },
  DELIVERED: { label: "Delivered", tone: "good" },
  DELIVERY_FAILED: { label: "Delivery failed", tone: "bad" },
  RETURNED_TO_SENDER: { label: "Came back", tone: "bad" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};
export const stockLevel = {
  "in-stock": { label: "In stock", tone: "good" },
  low: { label: "Low", tone: "wait" },
  out: { label: "Out of stock", tone: "bad" },
};
export const returnStatus = {
  REQUESTED: { label: "To decide", tone: "wait" },
  APPROVED: { label: "Waiting for the piece", tone: "info" },
  REJECTED: { label: "Refused", tone: "neutral" },
  INSPECTED: { label: "Received and checked", tone: "good" },
};
export const productStatus = {
  published: { label: "Published", tone: "good" },
  draft: { label: "Draft", tone: "wait" },
  archived: { label: "Archived", tone: "neutral" },
};
export const messageStatus = {
  WAITING: { label: "Waiting", tone: "wait" },
  SENDING: { label: "Sending", tone: "info" },
  SENT: { label: "Sent", tone: "good" },
  FAILED: { label: "Failed", tone: "bad" },
  EXPIRED: { label: "Not sent, too old", tone: "bad" },
};
export const messageKind = {
  ORDER_PLACED: "Order placed",
  PAYMENT_CONFIRMED: "Payment received",
  ORDER_PROCESSING: "Being prepared",
  ORDER_READY: "Packed",
  ORDER_CANCELLED: "Order cancelled",
  SHIPPED: "On its way",
  TRACKING_ADDED: "Tracking details",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  DELIVERY_FAILED: "Delivery failed",
};
export const movementType = {
  INITIAL_STOCK: { label: "Opening stock", sign: "+" },
  STOCK_RECEIVED: { label: "Received", sign: "+" },
  STOCK_ADJUSTMENT_INCREASE: { label: "Counted more", sign: "+" },
  STOCK_ADJUSTMENT_DECREASE: { label: "Counted less", sign: "−" },
  ORDER_RESERVED: { label: "Set aside for an order", sign: "" },
  ORDER_RESERVATION_RELEASED: { label: "Back on sale", sign: "" },
  ORDER_FULFILLED: { label: "Sent to a customer", sign: "−" },
  RETURN_RESTOCKED: { label: "Returned to stock", sign: "+" },
  DAMAGED_STOCK: { label: "Damaged", sign: "−" },
  LOST_STOCK: { label: "Lost", sign: "−" },
};
export const exceptionType = {
  STOCK_SHORT: "Paid, but there isn’t enough stock",
  PAID_AFTER_CANCEL: "Paid after it was cancelled: refund the customer in Paystack",
  PAID_TWICE: "Paid twice: refund the second payment in Paystack",
  PAYMENT_MISMATCH: "A payment didn’t match this order and was not accepted",
  PAYMENT_REVERSED: "The money went back to the customer",
  DELIVERY_FAILED: "The courier couldn’t deliver the parcel",
  PARCEL_RETURNED: "The parcel came back: send it again or refund the customer",
};
export const options = (labels) => Object.entries(labels).map(([value, { label }]) => ({ value, label }));
/** The address of a list without its page number, for links to other pages and for the filter bar. */
export const withoutPage = ({ page: _page, ...rest }) => rest;
