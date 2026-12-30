import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { forbidden, unauthenticated } from "@/server/errors/app-error";
import { findSession } from "@/server/modules/identity";
import { isStaff } from "./permissions";

/*
 * The only way the app learns who is asking. Each call checks the session in the
 * database, so a revoked session or a suspended account stops working at once.
 */

/* Route Handlers: failures become 401 or 403. */

export async function authenticate(request) {
  const session = await findSession(request.headers);
  if (!session) throw unauthenticated();
  return session.actor;
}

/** Null for a visitor. For what works with and without an account, such as the cart. */
export const getOptionalActor = async (request) => (await findSession(request.headers))?.actor ?? null;

/** Services still check the exact permission. */
export async function authenticateStaff(request) {
  const actor = await authenticate(request);
  if (!isStaff(actor)) throw forbidden();
  return actor;
}

/* Pages: failures become a redirect. Call these in the page itself, inside Suspense:
   a layout does not run again when moving between its pages. */

/** Null for a visitor. For showing things, not for allowing them. */
export const getSession = cache(async () => {
  await connection(); // Wait for a real visit: a prefetch must not read the database.
  return findSession(await headers());
});

const signInUrl = (page, next) => `${page}?next=${encodeURIComponent(next)}`;

export async function requireCustomerPage(path) {
  const session = await getSession();
  if (!session) redirect(signInUrl("/login", path));
  return session;
}

/** `permission` may be left out for a page that every member of staff can open. */
export async function requireStaffPage(path, permission) {
  const session = await getSession();
  if (!session) redirect(signInUrl("/admin/login", path));
  const { actor } = session;
  if (!isStaff(actor) || (permission && !actor.permissions.includes(permission))) {
    redirect("/admin/no-access");
  }
  return session;
}
