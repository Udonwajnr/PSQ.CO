/**
 * The store's own parcel statuses. Couriers use their own words; an integration translates them into
 * these, so nothing else has to know which courier it is.
 */
export const LEFT_THE_STORE = [
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "DELIVERY_FAILED",
  "RETURNED_TO_SENDER",
];
export const FINISHED = ["DELIVERED", "RETURNED_TO_SENDER", "CANCELLED"];

/** What staff can choose next. */
export const NEXT_FOR_STAFF = {
  PENDING: ["READY_FOR_PICKUP", "PICKED_UP", "OUT_FOR_DELIVERY", "CANCELLED"],
  READY_FOR_PICKUP: ["PICKED_UP", "OUT_FOR_DELIVERY", "CANCELLED"],
  PICKED_UP: ["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "RETURNED_TO_SENDER"],
  IN_TRANSIT: ["OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "RETURNED_TO_SENDER"],
  OUT_FOR_DELIVERY: ["DELIVERED", "DELIVERY_FAILED", "RETURNED_TO_SENDER"],
  DELIVERY_FAILED: ["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "RETURNED_TO_SENDER"],
  DELIVERED: [],
  RETURNED_TO_SENDER: [],
  CANCELLED: [],
};

const FORWARD = ["PENDING", "READY_FOR_PICKUP", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"];

/**
 * A courier's news can skip steps, because it does not report every one of them. It never goes back,
 * except after a failed delivery, when the parcel travels again.
 */
export function providerCanMove(from, to) {
  if (FINISHED.includes(from) || from === to) return false;
  if (NEXT_FOR_STAFF[from].includes(to)) return true;
  if (to === "DELIVERY_FAILED" || to === "RETURNED_TO_SENDER") return true;
  return FORWARD.includes(from) && FORWARD.indexOf(to) > FORWARD.indexOf(from);
}
