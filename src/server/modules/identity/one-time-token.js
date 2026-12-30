import "server-only";
import { randomBytes } from "node:crypto";
import { getDatabase } from "@/server/db/connection";
import { badRequest } from "@/server/errors/app-error";
import { getEngine } from "./auth.engine";

const HOUR = 60 * 60 * 1000;

/** Better Auth reads "reset-password" tokens itself and expects their value to be the bare user ID. */
const PURPOSES = {
  "verify-email": { lifetime: 24 * HOUR, value: (id) => `verify-email:${id}` },
  "reset-password": { lifetime: HOUR, value: (id) => String(id) },
  // The new address travels inside the record, never in the link.
  "change-email": { lifetime: 24 * HOUR, value: (id, email) => `change-email:${id}:${email}` },
  "staff-invitation": { lifetime: 72 * HOUR, value: (id) => `staff-invitation:${id}` },
};

export const lifetimeOf = (purpose) => PURPOSES[purpose].lifetime;

export const invalidToken = () =>
  badRequest("This link has expired or was already used. Ask for a new one.", {
    details: [{ field: "token", message: "Expired, used or incomplete." }],
  });

const store = async () => (await getEngine().$context).internalAdapter;

/** Returns the only copy of the token; the database keeps its hash. Any earlier link stops working. */
export async function issueToken(purpose, ownerId, extra) {
  const { lifetime, value } = PURPOSES[purpose];
  const adapter = await store();
  const token = randomBytes(32).toString("base64url");
  const earlier = extra === undefined ? value(ownerId) : { startsWith: value(ownerId, "") };
  await getDatabase().oneTimeToken.deleteMany({ where: { value: earlier } });
  await adapter.createVerificationValue({
    identifier: `${purpose}:${token}`,
    value: value(ownerId, extra),
    expiresAt: new Date(Date.now() + lifetime),
  });
  return token;
}

const ownerOf = (purpose, record) => record.value.slice(purpose.length + 1);

/** Whom a link belongs to, without using it up. Null when it is not valid. */
export async function findTokenOwner(purpose, token) {
  const record = await (await store()).findVerificationValue(`${purpose}:${token}`);
  return record && record.expiresAt > new Date() ? ownerOf(purpose, record) : null;
}

/** Uses the link up. Of two simultaneous calls only one succeeds. */
export async function consumeToken(purpose, token) {
  const record = await (await store()).consumeVerificationValue(`${purpose}:${token}`);
  if (!record) throw invalidToken();
  return ownerOf(purpose, record);
}

/** Every link of one person stops working. */
export const forgetTokens = (tx, userId) =>
  tx.oneTimeToken.deleteMany({
    where: {
      OR: [
        { value: userId },
        { value: `verify-email:${userId}` },
        { value: { startsWith: `change-email:${userId}:` } },
      ],
    },
  });
