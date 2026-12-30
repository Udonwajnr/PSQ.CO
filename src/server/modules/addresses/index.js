import "server-only";

/** A customer's saved delivery addresses. */
export { createAddressSchema, deliveryAddressSchema, updateAddressSchema } from "./address.schema";
export { createAddress, deleteAddress, getAddress, listAddresses, updateAddress } from "./address.service";
