import "server-only";
import sharp from "sharp";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { uniqueViolation } from "@/server/db/errors";
import {
  conflict,
  notFoundError,
  unauthenticated,
  unsupportedMediaType,
  validationError,
} from "@/server/errors/app-error";
import {
  accountDeletedMessage,
  alreadyRegisteredMessage,
  changeEmailMessage,
  deliver,
  deliveryMode,
  emailChangedMessage,
} from "@/server/integrations/email";
import { logger } from "@/server/logging/logger";
import { forgetPerson } from "@/server/modules/audit";
import { toProfile } from "./identity.view";
import { consumeToken, findTokenOwner, forgetTokens, invalidToken, issueToken } from "./one-time-token";
import { passwordMatches, wrongPassword } from "./session.service";

/* What people do to their own account. Each needs the password, or a session plus a one-time link. */

async function confirmPassword(actor, password) {
  if (!actor) throw unauthenticated();
  if (!(await passwordMatches(actor.id, password))) throw wrongPassword();
  return getDatabase().user.findUniqueOrThrow({ where: { id: actor.id } });
}

/** A password was typed correctly a moment ago, so a failed email here must not look like a failure. */
const notify = (message) =>
  deliver(message).catch((error) => logger.error("Notice not sent", { kind: message.kind, error }));

/** Nothing changes until the link sent to the new address is opened by the same, signed-in person. */
export async function requestEmailChange(actor, { email, password }) {
  const delivery = deliveryMode();
  const user = await confirmPassword(actor, password);
  if (user.email === email) {
    throw validationError(undefined, {
      details: [{ field: "email", message: "This is already your address." }],
    });
  }
  // The answer is the same when the address has an account. Only its owner's inbox says so.
  const taken = await getDatabase().user.findUnique({ where: { email }, select: { id: true } });
  await deliver(
    taken
      ? alreadyRegisteredMessage(email)
      : changeEmailMessage(email, await issueToken("change-email", user.id, email)),
  );
  return { delivery };
}

/**
 * The session check matters: a mistyped address reaches a stranger, and without it their click would
 * hand them the account.
 */
export async function confirmEmailChange(actor, { token }, currentSessionId) {
  if (!actor) throw unauthenticated();
  const [ownerId, email] = splitOwner(await findTokenOwner("change-email", token));
  if (ownerId !== actor.id) throw invalidToken();
  await consumeToken("change-email", token);
  const before = await getDatabase().user.findUniqueOrThrow({ where: { id: actor.id } });
  try {
    const user = await runInTransaction(async (tx) => {
      await forgetTokens(tx, actor.id); // Reset links went to the old address.
      await tx.session.deleteMany({ where: { userId: actor.id, id: { not: currentSessionId } } });
      return tx.user.update({ where: { id: actor.id }, data: { email, emailVerified: true } });
    });
    await notify(emailChangedMessage(before.email));
    return toProfile(user);
  } catch (error) {
    if (uniqueViolation(error)) throw conflict("This address already has an account.", { cause: error });
    throw error;
  }
}

function splitOwner(value) {
  const at = value?.indexOf(":") ?? -1;
  return at < 0 ? [null, null] : [value.slice(0, at), value.slice(at + 1)];
}

/**
 * Erases the account: details, addresses, photo, sessions. Orders stay, because the store must keep
 * its sales records; each has its own copy of the buyer's details and loses its link to the account.
 */
export async function deleteAccount(actor, { password }) {
  const user = await confirmPassword(actor, password);
  if (user.role !== "CUSTOMER") {
    throw conflict("Staff accounts can’t be deleted here. Ask the owner to take you off the team first.");
  }
  await runInTransaction(async (tx) => {
    await forgetTokens(tx, user.id);
    await forgetPerson(tx, user);
    const { count } = await tx.user.deleteMany({ where: { id: user.id, role: "CUSTOMER" } });
    if (count === 0) throw conflict();
  });
  logger.info("Account deleted", { userId: user.id });
  await notify(accountDeletedMessage(user.email));
  return { deleted: true };
}

const PHOTO_SIZE = 320;
const PHOTO_FORMATS = ["jpeg", "png", "webp"];
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;

/** Re-encoded from its pixels, which also drops the place and camera details phones store in photos. */
export async function savePhoto(actor, bytes) {
  if (!actor) throw unauthenticated();
  const data = await shrink(bytes);
  const image = `/api/account/photo?v=${Date.now().toString(36)}`;
  await runInTransaction(async (tx) => {
    await tx.profilePhoto.upsert({
      where: { userId: actor.id },
      create: { userId: actor.id, data },
      update: { data },
    });
    await tx.user.update({ where: { id: actor.id }, data: { image } });
  });
  return { image };
}

async function shrink(bytes) {
  const refuse = (cause) =>
    unsupportedMediaType("Use a JPEG, PNG or WebP picture.", {
      details: [{ field: "photo", message: "Use a JPEG, PNG or WebP picture." }],
      cause,
    });
  try {
    // The limit stops a tiny file that unpacks into billions of pixels.
    const picture = sharp(bytes, { limitInputPixels: 60_000_000, failOn: "error" });
    const { format } = await picture.metadata();
    if (!PHOTO_FORMATS.includes(format)) throw refuse();
    return await picture
      .rotate() // Phones store the turn separately; apply it before the details are dropped.
      .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover", position: "attention" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    throw error.status ? error : refuse(error);
  }
}

export async function removePhoto(actor) {
  if (!actor) throw unauthenticated();
  await runInTransaction(async (tx) => {
    await tx.profilePhoto.deleteMany({ where: { userId: actor.id } });
    await tx.user.update({ where: { id: actor.id }, data: { image: null } });
  });
  return { image: null };
}

/** The caller's own picture. There is no way to ask for anyone else's. */
export async function readPhoto(actor) {
  if (!actor) throw unauthenticated();
  const photo = await getDatabase().profilePhoto.findUnique({ where: { userId: actor.id } });
  if (!photo) throw notFoundError("There is no photo.");
  return photo.data;
}
