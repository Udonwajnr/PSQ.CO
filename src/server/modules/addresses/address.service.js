import "server-only";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { uniqueViolation } from "@/server/db/errors";
import { conflict, notFoundError, unauthenticated, validationError } from "@/server/errors/app-error";

const MAX_ADDRESSES = 20;

/*
 * Every query includes the caller's own ID, so another person's address is simply "not found".
 * Checkout must copy the address onto the order, because an address can be edited or deleted later.
 */
const missing = () => notFoundError("There is no such address.");
const ownerOf = (actor) => {
  if (!actor) throw unauthenticated();
  return actor.id;
};

const toView = (address) => ({
  id: address.id,
  label: address.label,
  recipientName: address.recipientName,
  phone: address.phone,
  street: address.street,
  streetExtra: address.streetExtra,
  city: address.city,
  state: address.state,
  postalCode: address.postalCode,
  country: address.country,
  isDefault: address.isDefault,
});

/** Runs a change; two changes to the default at the same moment end in a 409 for one of them. */
async function change(work) {
  try {
    return await runInTransaction(work);
  } catch (error) {
    if (uniqueViolation(error)) throw conflict(undefined, { cause: error });
    throw error;
  }
}

const clearDefault = (tx, userId) =>
  tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });

/** The default first, then the newest. */
export async function listAddresses(actor) {
  const addresses = await getDatabase().address.findMany({
    where: { userId: ownerOf(actor) },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  });
  return addresses.map(toView);
}

export async function getAddress(actor, id) {
  const address = await getDatabase().address.findFirst({ where: { id, userId: ownerOf(actor) } });
  if (!address) throw missing();
  return toView(address);
}

/** The first address becomes the default. */
export async function createAddress(actor, input) {
  const userId = ownerOf(actor);
  return change(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES) {
      throw conflict(`You can save up to ${MAX_ADDRESSES} addresses. Delete one first.`);
    }
    const isDefault = count === 0 || input.isDefault === true;
    if (isDefault) await clearDefault(tx, userId);
    return toView(await tx.address.create({ data: { ...input, userId, isDefault } }));
  });
}

export async function updateAddress(actor, id, input) {
  const userId = ownerOf(actor);
  return change(async (tx) => {
    const address = await tx.address.findFirst({ where: { id, userId } });
    if (!address) throw missing();
    if (address.isDefault && input.isDefault === false) {
      throw validationError(undefined, {
        details: [{ field: "isDefault", message: "Make another address the default instead." }],
      });
    }
    if (input.isDefault && !address.isDefault) await clearDefault(tx, userId);
    return toView(await tx.address.update({ where: { id, userId }, data: input }));
  });
}

/** When the default goes, the newest remaining address takes its place. */
export async function deleteAddress(actor, id) {
  const userId = ownerOf(actor);
  return change(async (tx) => {
    const address = await tx.address.findFirst({ where: { id, userId } });
    if (!address) throw missing();
    await tx.address.deleteMany({ where: { id, userId } });
    if (address.isDefault) {
      const next = await tx.address.findFirst({
        where: { userId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
    return { id, deleted: true };
  });
}
