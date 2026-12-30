/** Which messages customers get. Take a line out to stop sending that one. */
export const sentToCustomers = [
  "ORDER_PLACED",
  "PAYMENT_CONFIRMED",
  "ORDER_PROCESSING",
  "ORDER_READY",
  "ORDER_CANCELLED",
  "SHIPPED",
  "TRACKING_ADDED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "DELIVERY_FAILED",
];

/** Minutes to wait after each failed try. After the last one, staff can still try again by hand. */
export const RETRY_AFTER_MINUTES = [1, 5, 30, 120, 720];
/** "Your parcel is on its way" is only confusing a week later. */
export const TOO_OLD_AFTER_HOURS = 48;
