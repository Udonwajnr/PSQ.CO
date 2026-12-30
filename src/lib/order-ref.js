/** An order number, or the key of a private link. */
export const ORDER_REF = /^(PSQ-[2-9A-HJ-NP-Z]{8}|[\w-]{43})$/;

/** The page of an order: in the account for a number, the private page for a key. */
export const orderPath = (ref) => (ref.startsWith("PSQ-") ? `/account/orders/${ref}` : `/order/${ref}`);
