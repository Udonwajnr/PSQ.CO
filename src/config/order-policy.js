/**
 * The store's rules about time. ASSUMPTIONS until the client confirms them.
 */
/** Prices on an unpaid order are kept this long. Then it is cancelled. */
export const PAY_WITHIN_HOURS = 48;
/** Stock is set aside this long each time a customer starts to pay. */
export const HOLD_MINUTES = 30;
/** A return can be asked for this long after delivery. */
export const RETURN_WITHIN_DAYS = 14;
