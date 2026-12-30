import "server-only";
import { getDatabase } from "@/server/db/connection";
import { conflict, unauthenticated } from "@/server/errors/app-error";
import {
  canSendEmail,
  deliver,
  deliveryMode,
  passwordChangedMessage,
  passwordResetMessage,
  verificationMessage,
} from "@/server/integrations/email";
import { getEngine } from "./auth.engine";
import { toProfile } from "./identity.view";
import { consumeToken, findTokenOwner, invalidToken, issueToken } from "./one-time-token";
import { logIn, passwordMatches, wrongPassword } from "./session.service";

/*
 * `defer` runs work after the answer has been sent. Looking up an account and emailing it happens
 * there, so an answer never takes longer, or reads differently, when the account exists.
 */
const immediately = (work) => work();

const findUser = (where) => getDatabase().user.findFirst({ where });

/** Opens a customer account. False, changing nothing, when the address is taken. */
export async function createCustomer({ firstName, lastName, email, password }) {
  const engine = getEngine();
  try {
    const answer = await engine.api.signUpEmail({
      body: { name: `${firstName} ${lastName}`, firstName, lastName, email, password },
    });
    // For a taken address Better Auth answers with an invented user, so compare it with the real one.
    return (await findUser({ email }))?.id === answer.user.id;
  } catch (error) {
    // Two registrations at once: the unique index refuses the second one.
    if (!(await findUser({ email }))) throw error;
    return false;
  }
}

/**
 * Opens an account and signs in. No email is needed; when the server can send one, a link to confirm
 * the address goes out too, but nothing waits for it. Returns the Set-Cookie values.
 */
export async function register(input, headers, { defer = immediately } = {}) {
  if (!(await createCustomer(input))) {
    const message = "This address already has an account. Sign in instead.";
    throw conflict(message, { details: [{ field: "email", message }] });
  }
  if (canSendEmail()) {
    await defer(async () => {
      const user = await findUser({ email: input.email, status: "active", emailVerified: false });
      if (user) await sendVerification(user);
    });
  }
  return (await logIn(input, headers)).cookies;
}

const sendVerification = async (user) =>
  deliver(verificationMessage(user.email, await issueToken("verify-email", user.id)));

export async function resendVerification({ email }, { defer = immediately } = {}) {
  const delivery = deliveryMode();
  await defer(async () => {
    const user = await findUser({ email, status: "active", emailVerified: false });
    if (user) await sendVerification(user);
  });
  return { delivery };
}

/**
 * Confirms the address and signs in. The password is needed because anyone can register anyone's
 * address: without it, a victim's click would open an account whose password a stranger chose.
 */
export async function verifyEmail({ token, password }, headers) {
  const userId = await findTokenOwner("verify-email", token);
  const user = userId && (await findUser({ id: userId, status: "active" }));
  if (!user) throw invalidToken();
  if (!(await passwordMatches(user.id, password))) throw wrongPassword();
  await consumeToken("verify-email", token);
  await getDatabase().user.update({ where: { id: user.id }, data: { emailVerified: true } });
  return (await logIn({ email: user.email, password }, headers)).cookies;
}

export async function requestPasswordReset({ email }, { defer = immediately } = {}) {
  const delivery = deliveryMode();
  await defer(async () => {
    const user = await findUser({ email, status: "active" });
    if (user) await deliver(passwordResetMessage(user.email, await issueToken("reset-password", user.id)));
  });
  return { delivery };
}

/** Uses the link up, sets the password and ends every session, together or not at all. */
export async function resetPassword({ token, password }, { defer = immediately } = {}) {
  const engine = getEngine();
  // Better Auth stores the bare user ID for this purpose. See one-time-token.js.
  const record = await (
    await engine.$context
  ).internalAdapter.findVerificationValue(`reset-password:${token}`);
  try {
    await engine.api.resetPassword({ body: { newPassword: password, token } });
  } catch (error) {
    if (error.body?.code === "INVALID_TOKEN" || error.body?.code === "USER_NOT_FOUND") throw invalidToken();
    throw error;
  }
  await defer(async () => {
    const user = await findUser({ id: record.value });
    if (user) await deliver(passwordChangedMessage(user.email));
  });
  return { changed: true };
}

export async function updateProfile(actor, input) {
  const user = await findUser({ id: actor.id });
  if (!user) throw unauthenticated();
  const { firstName, lastName } = { ...user, ...input };
  return toProfile(
    await getDatabase().user.update({
      where: { id: user.id },
      data: { ...input, name: `${firstName} ${lastName}` },
    }),
  );
}
