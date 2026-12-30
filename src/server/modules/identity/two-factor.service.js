import "server-only";
import { isStaff } from "@/server/auth/permissions";
import { runInTransaction } from "@/server/db/connection";
import {
  conflict,
  forbidden,
  tooManyRequests,
  unauthenticated,
  validationError,
} from "@/server/errors/app-error";
import { recordChange } from "@/server/modules/audit";
import { getEngine } from "./auth.engine";
import { wrongPassword } from "./session.service";

/*
 * Two-step sign-in for staff: a password, then a six-digit code from an authenticator app. Better
 * Auth makes and checks the codes, limits wrong guesses and locks the account for a while after ten.
 */

const ERRORS = {
  INVALID_PASSWORD: wrongPassword,
  INVALID_CODE: () => wrongCode(),
  INVALID_BACKUP_CODE: () => wrongCode(),
  INVALID_TWO_FACTOR_COOKIE: () => unauthenticated("That took too long. Sign in again."),
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: () => unauthenticated("Too many wrong codes. Sign in again."),
  ACCOUNT_TEMPORARILY_LOCKED: () => tooManyRequests("Too many wrong codes. Wait 15 minutes, then try again."),
  TOTP_ALREADY_ENABLED: () => conflict("Two-step sign-in is already on."),
  TOTP_NOT_ENABLED: () => conflict("Start setting up two-step sign-in first."),
  TWO_FACTOR_NOT_ENABLED: () => conflict("Two-step sign-in is off."),
  FAILED_TO_CREATE_SESSION: () => forbidden("This account has been suspended. Contact the store."),
};
const wrongCode = () =>
  validationError("That code isn’t right.", {
    details: [{ field: "code", message: "That code isn’t right. Check the newest one in your app." }],
  });

async function call(endpoint, headers, body) {
  try {
    const { response, headers: answer } = await getEngine().api[endpoint]({
      headers,
      body,
      returnHeaders: true,
    });
    return { response, cookies: answer.getSetCookie() };
  } catch (error) {
    const known = ERRORS[error.body?.code];
    throw known ? known() : error;
  }
}

function requireStaffMember(actor) {
  if (!actor) throw unauthenticated();
  if (!isStaff(actor)) throw forbidden("Two-step sign-in is for staff accounts.");
}

/** The second step of signing in. Accepts a code from the app or one of the backup codes. */
export async function finishLogIn({ code }, headers) {
  const endpoint = /^\d{6}$/.test(code) ? "verifyTOTP" : "verifyBackupCode";
  return (await call(endpoint, headers, { code })).cookies;
}

/** Returns the only readable copy of the secret and the backup codes. Nothing is on until confirmed. */
export async function startTwoFactor(actor, { password }, headers) {
  requireStaffMember(actor);
  const { response } = await call("enableTwoFactor", headers, { password });
  return { uri: response.totpURI, backupCodes: response.backupCodes };
}

/** Turns it on once the app has shown a correct code. Returns the Set-Cookie values. */
export async function confirmTwoFactor(actor, { code }, headers) {
  requireStaffMember(actor);
  const { cookies } = await call("verifyTOTP", headers, { code });
  await runInTransaction((tx) =>
    recordChange(tx, "two-factor.on", { actorId: actor.id, targetId: actor.id }),
  );
  return cookies;
}

export async function stopTwoFactor(actor, { password }, headers) {
  requireStaffMember(actor);
  const { cookies } = await call("disableTwoFactor", headers, { password });
  await runInTransaction((tx) =>
    recordChange(tx, "two-factor.off", { actorId: actor.id, targetId: actor.id }),
  );
  return cookies;
}

/** Replaces every earlier backup code. */
export async function renewBackupCodes(actor, { password }, headers) {
  requireStaffMember(actor);
  const { response } = await call("generateBackupCodes", headers, { password });
  return { backupCodes: response.backupCodes };
}
