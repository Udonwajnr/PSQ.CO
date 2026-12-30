import "server-only";
import { forbidden, unauthenticated } from "@/server/errors/app-error";

/** Everything a member of staff can be allowed to do. Code asks for one of these, never for a role. */
export const PERMISSIONS = [
  "products.read",
  "products.create",
  "products.update",
  "products.delete",
  "categories.manage",
  "inventory.read",
  "inventory.receive",
  "inventory.update",
  "inventory.adjust",
  "inventory.history.read",
  "orders.read",
  "orders.update",
  "orders.fulfil",
  "orders.cancel",
  "returns.read",
  "returns.manage",
  "customers.read",
  "analytics.read",
  "settings.manage",
  "staff.manage",
];

/** Lowest to highest. People manage only those below them. */
export const ROLES = ["CUSTOMER", "STAFF", "MANAGER", "ADMIN", "OWNER"];

/** The roles an invitation may give. The owner is created by `npm run owner:create` only. */
export const STAFF_ROLES = ["STAFF", "MANAGER", "ADMIN"];

/** The most each role can ever be granted. The owner always has everything. */
const LIMITS = {
  CUSTOMER: [],
  STAFF: [
    "products.read",
    "inventory.read",
    "inventory.receive",
    "inventory.update",
    "inventory.history.read",
    "orders.read",
    "orders.update",
    "orders.fulfil",
    "returns.read",
    "customers.read",
  ],
  MANAGER: PERMISSIONS.filter((name) => !["settings.manage", "staff.manage"].includes(name)),
  ADMIN: PERMISSIONS,
  OWNER: PERMISSIONS,
};

const rank = (role) => ROLES.indexOf(role);

/** Stored grants are cut to the role's limit, so a stale or edited record cannot exceed it. */
export function effectivePermissions({ role, permissions = [] }) {
  if (role === "OWNER") return [...PERMISSIONS];
  return (LIMITS[role] ?? []).filter((name) => permissions.includes(name));
}

export const isStaff = (user) => rank(user?.role) > 0;

/**
 * Called by every staff-only service, so a route that forgets to authenticate
 * still fails closed. An actor is `{ id, role, permissions }`.
 */
export function requirePermission(actor, permission) {
  if (!actor) throw unauthenticated();
  if (!actor.permissions.includes(permission)) throw forbidden();
}

/** Nobody can change themselves, an equal or a superior. */
export function requireAuthorityOver(actor, target) {
  requirePermission(actor, "staff.manage");
  if (!outranks(actor, target)) throw forbidden();
}

/** The roles someone may give, each with the permissions they may add to it. For building a form. */
export const grantableBy = (actor) =>
  Object.fromEntries(
    STAFF_ROLES.filter((role) => rank(role) < rank(actor.role)).map((role) => [
      role,
      LIMITS[role].filter((name) => actor.permissions.includes(name)),
    ]),
  );
export const outranks = (actor, target) => actor.id !== target.id && rank(actor.role) > rank(target.role);

/** Nobody can hand out a role equal to their own, or a permission they do not have. */
export function requireAuthorityToGrant(actor, { role, permissions }) {
  requirePermission(actor, "staff.manage");
  const allowed = LIMITS[role] ?? [];
  const mayGrant = (name) => allowed.includes(name) && actor.permissions.includes(name);
  if (rank(actor.role) <= rank(role) || !permissions.every(mayGrant)) {
    throw forbidden("You cannot give this role or one of these permissions.");
  }
}
