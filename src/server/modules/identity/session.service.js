import "server-only";
import { getDatabase } from "@/server/db/connection";
import { forbidden, notFoundError, unauthenticated } from "@/server/errors/app-error";
import { getEngine } from "./auth.engine";
import { toActor, toProfile, toSessionView } from "./identity.view";

const wrongLogin = () => unauthenticated("That email and password don’t match.");
export const wrongPassword = () =>
  unauthenticated("That password isn’t right.", {
    details: [{ field: "password", message: "That password isn’t right." }],
  });

/** Null unless the cookie belongs to a live session of an active account. */
export async function findSession(headers) {
  if (!headers.get("cookie")) return null;
  const engine = getEngine();
  const found = await engine.api.getSession({ headers });
  if (!found || found.user.status !== "active" || !found.user.emailVerified) return null;
  return { sessionId: found.session.id, actor: toActor(found.user), profile: toProfile(found.user) };
}

/**
 * Checks the password and starts a session. `cookies` are Set-Cookie values; the token inside them
 * goes nowhere else. With two-step sign-in there is no session yet: `needsCode` is true and the
 * cookies only let finishLogIn() continue, for ten minutes.
 */
export async function logIn({ email, password }, headers) {
  const engine = getEngine();
  try {
    const { response, headers: answer } = await engine.api.signInEmail({
      body: { email, password },
      headers,
      returnHeaders: true,
    });
    return { needsCode: response.twoFactorRedirect === true, cookies: answer.getSetCookie() };
  } catch (error) {
    // The last two are only reached with the right password, so they tell a stranger nothing.
    if (error.body?.code === "INVALID_EMAIL_OR_PASSWORD") throw wrongLogin();
    if (error.body?.code === "EMAIL_NOT_VERIFIED") {
      throw forbidden("Confirm your email address first.", {
        details: [{ field: "email", message: "Not confirmed yet." }],
      });
    }
    if (error.body?.code === "FAILED_TO_CREATE_SESSION") {
      throw forbidden("This account has been suspended. Contact the store.");
    }
    throw error;
  }
}

/** Ends this session in the database and returns the cookies that clear the browser. */
export async function logOut(headers) {
  const engine = getEngine();
  const { headers: answer } = await engine.api.signOut({ headers, returnHeaders: true });
  return answer.getSetCookie();
}

export async function passwordMatches(userId, password) {
  const engine = getEngine();
  const credential = await getDatabase().account.findFirst({
    where: { userId, providerId: "credential" },
    select: { password: true },
  });
  if (!credential?.password) return false;
  return (await engine.$context).password.verify({ hash: credential.password, password });
}

/** The caller's own sessions. Never includes a token. */
export async function listSessions(actor, currentId) {
  const sessions = await getDatabase().session.findMany({
    where: { userId: actor.id, expiresAt: { gt: new Date() } },
    omit: { token: true },
    orderBy: { createdAt: "desc" },
  });
  return sessions.map((session) => toSessionView(session, currentId));
}

export async function endSession(actor, id) {
  const { count } = await getDatabase().session.deleteMany({ where: { id, userId: actor.id } });
  if (count === 0) throw notFoundError("There is no such session.");
  return { id, ended: true };
}

export async function endAllSessions(actor) {
  const { count } = await getDatabase().session.deleteMany({ where: { userId: actor.id } });
  return { ended: count };
}
