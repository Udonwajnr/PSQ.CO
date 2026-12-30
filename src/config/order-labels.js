/** What customers read. Staff wording is in staff-labels.js. */
export const orderStatus = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  PROCESSING: "Being prepared",
  READY_FOR_SHIPMENT: "Packed",
  SHIPPED: "On its way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
/** The way of an order that goes well. */
export const orderJourney = ["CONFIRMED", "PROCESSING", "READY_FOR_SHIPMENT", "SHIPPED", "DELIVERED"];

export const paymentStatus = {
  UNPAID: "Not paid",
  PENDING: "Payment started",
  PAID: "Paid",
  REVERSED: "Payment returned",
};
export const returnStatus = {
  REQUESTED: "Waiting for the store’s answer",
  APPROVED: "Approved",
  REJECTED: "Not accepted",
  INSPECTED: "Received and checked",
};

/** `next` says what a customer can expect when that isn’t plain from the name. */
export const parcelStatus = {
  PICKED_UP: { name: "Collected by the carrier" },
  IN_TRANSIT: { name: "In transit" },
  OUT_FOR_DELIVERY: { name: "Out for delivery" },
  DELIVERED: { name: "Delivered" },
  DELIVERY_FAILED: {
    name: "Delivery didn’t succeed",
    next: "The carrier couldn’t hand over your parcel. The store has been told and will arrange what happens next.",
  },
  RETURNED_TO_SENDER: {
    name: "Returned to the store",
    next: "Your parcel came back to the store. The store will contact you about sending it again.",
  },
};
