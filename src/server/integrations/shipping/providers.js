import "server-only";

/** Staff write down where the parcel is. Works with any courier, or the store's own rider. */
const manual = { id: "manual", name: "Followed by staff", isReady: () => true };

export const providers = [manual];
