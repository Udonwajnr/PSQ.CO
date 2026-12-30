import "server-only";
import {
  effectivePermissions,
  requireAuthorityOver,
  requireAuthorityToGrant,
  requirePermission,
  STAFF_ROLES,
} from "@/server/auth/permissions";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { conflict, notFoundError, validationError } from "@/server/errors/app-error";
import { deliver, deliveryMode, staffInvitationMessage } from "@/server/integrations/email";
import { recordChange } from "@/server/modules/audit";
import { createCustomer } from "./account.service";
import { getEngine, PASSWORD_LENGTH } from "./auth.engine";
import { toActor, toInvitationView, toStaffView } from "./identity.view";
import { consumeToken, findTokenOwner, invalidToken, issueToken, lifetimeOf } from "./one-time-token";
import { logIn, passwordMatches, wrongPassword } from "./session.service";

const missing = () => notFoundError("There is no such member of staff.");

export async function listStaff(actor) {
  requirePermission(actor, "staff.manage");
  const staff = await getDatabase().user.findMany({
    where: { role: { in: [...STAFF_ROLES, "OWNER"] } },
    orderBy: { createdAt: "asc" },
  });
  return staff.map(toStaffView);
}

/** Customers are not staff: the way in is an invitation they accept. */
async function findMember(id) {
  const member = await getDatabase().user.findFirst({ where: { id, role: { not: "CUSTOMER" } } });
  if (!member) throw missing();
  return member;
}

/** Changes a role, permissions or status, and ends that person's sessions so it applies at once. */
export async function updateStaff(actor, id, input) {
  requirePermission(actor, "staff.manage");
  const target = await findMember(id);
  requireAuthorityOver(actor, target);

  const role = input.role ?? target.role;
  const permissions =
    role === "CUSTOMER" ? [] : (input.permissions ?? effectivePermissions({ ...target, role }));
  if (role === "CUSTOMER" && input.permissions?.length > 0) {
    throw validationError(undefined, {
      details: [{ field: "permissions", message: "A customer cannot have staff permissions." }],
    });
  }
  if (input.role !== undefined || input.permissions !== undefined) {
    requireAuthorityToGrant(actor, { role, permissions });
  }

  const updated = await runInTransaction(async (tx) => {
    // Matching the role we judged: if someone changed it meanwhile, the decision no longer holds.
    const [user] = await tx.user.updateManyAndReturn({
      where: { id, role: target.role },
      data: { role, permissions, status: input.status },
    });
    if (!user) throw conflict();
    await tx.session.deleteMany({ where: { userId: id } });
    // Customers have no page to manage it, so it must not lock them out.
    if (role === "CUSTOMER") await removeTwoFactor(tx, id);
    const seen = ({ role: r, permissions: p, status: s }) => ({ role: r, permissions: p, status: s });
    await recordChange(tx, "staff.changed", {
      actorId: actor.id,
      targetId: id,
      details: { from: seen({ ...target, permissions: effectivePermissions(target) }), to: seen(user) },
    });
    return user;
  });
  return toStaffView(updated);
}

export async function endStaffSessions(actor, id) {
  requirePermission(actor, "staff.manage");
  requireAuthorityOver(actor, await findMember(id));
  return runInTransaction(async (tx) => {
    const { count } = await tx.session.deleteMany({ where: { userId: id } });
    await recordChange(tx, "staff.signed-out", { actorId: actor.id, targetId: id, details: { count } });
    return { ended: count };
  });
}

const removeTwoFactor = async (tx, id) => {
  await tx.twoFactor.deleteMany({ where: { userId: id } });
  await tx.user.update({ where: { id }, data: { twoFactorEnabled: false } });
};

/** For someone who lost both their phone and their backup codes. They sign in with the password again. */
export async function resetStaffTwoFactor(actor, id) {
  requirePermission(actor, "staff.manage");
  requireAuthorityOver(actor, await findMember(id));
  return runInTransaction(async (tx) => {
    await removeTwoFactor(tx, id);
    await tx.session.deleteMany({ where: { userId: id } });
    await recordChange(tx, "two-factor.reset", { actorId: actor.id, targetId: id });
    return { id, reset: true };
  });
}

export async function listInvitations(actor) {
  requirePermission(actor, "staff.manage");
  const open = await getDatabase().staffInvitation.findMany({
    where: { expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  return open.map(toInvitationView);
}

/** Inviting the same address again replaces the earlier invitation. */
export async function inviteStaff(actor, { email, role, permissions }) {
  requireAuthorityToGrant(actor, { role, permissions });
  const delivery = deliveryMode();
  const database = getDatabase();
  if (await database.user.findFirst({ where: { email, role: { not: "CUSTOMER" } } })) {
    throw conflict("This person is already on the team. Change their role instead.");
  }
  const existing = await database.staffInvitation.findUnique({ where: { email } });
  // An open invitation carries authority too, so replacing one needs the same standing.
  if (existing) requireAuthorityToGrant(actor, existing);
  const terms = {
    role,
    permissions,
    invitedById: actor.id,
    expiresAt: new Date(Date.now() + lifetimeOf("staff-invitation")),
  };
  const invitation = await runInTransaction(async (tx) => {
    await recordChange(tx, "invitation.sent", {
      actorId: actor.id,
      targetName: email,
      details: { role, permissions },
    });
    return tx.staffInvitation.upsert({ where: { email }, create: { email, ...terms }, update: terms });
  });
  await deliver(staffInvitationMessage(email, await issueToken("staff-invitation", invitation.id)));
  return { ...toInvitationView(invitation), delivery };
}

export async function revokeInvitation(actor, id) {
  requirePermission(actor, "staff.manage");
  const invitation = await getDatabase().staffInvitation.findUnique({ where: { id } });
  if (!invitation) throw notFoundError("There is no such invitation.");
  requireAuthorityToGrant(actor, invitation);
  await runInTransaction(async (tx) => {
    await tx.staffInvitation.deleteMany({ where: { id } });
    await tx.oneTimeToken.deleteMany({ where: { value: `staff-invitation:${id}` } });
    await recordChange(tx, "invitation.revoked", { actorId: actor.id, targetName: invitation.email });
  });
  return { id, revoked: true };
}

const findByEmail = (email) => getDatabase().user.findUnique({ where: { email } });

/** The invitation behind a link, or null. Fails too when the sender has since lost the authority. */
async function findOpenInvitation(token) {
  const id = await findTokenOwner("staff-invitation", token);
  const invitation =
    id &&
    (await getDatabase().staffInvitation.findFirst({
      where: { id, expiresAt: { gt: new Date() } },
      include: { invitedBy: true },
    }));
  if (!invitation) return null;
  const sender = invitation.invitedBy.status === "active" ? invitation.invitedBy : null;
  try {
    requireAuthorityToGrant(sender && toActor(sender), invitation);
    return invitation;
  } catch {
    return null;
  }
}

/** For the acceptance page. Holding the link proves the reader owns the inbox. */
export async function describeInvitation(token) {
  const invitation = await findOpenInvitation(token);
  if (!invitation) return null;
  const hasAccount = Boolean(await findByEmail(invitation.email));
  return { email: invitation.email, role: invitation.role, hasAccount };
}

/**
 * Turns an existing customer into staff after a password check, or opens an account first. Either
 * way there is one account per person, which can still shop. Returns the Set-Cookie values.
 */
export async function acceptInvitation({ token, password, firstName, lastName }, headers) {
  const invitation = await findOpenInvitation(token);
  if (!invitation) throw invalidToken();
  const { email, role, permissions } = invitation;

  if (!(await findByEmail(email))) {
    checkNewAccount({ firstName, lastName, password });
    await createCustomer({ firstName, lastName, email, password });
  }
  const user = await findByEmail(email);
  if (user?.role !== "CUSTOMER" || user.status !== "active") throw invalidToken();
  if (!(await passwordMatches(user.id, password))) throw wrongPassword();

  await consumeToken("staff-invitation", token);
  await runInTransaction(async (tx) => {
    const { count } = await tx.staffInvitation.deleteMany({
      where: { id: invitation.id, role, permissions: { equals: permissions } },
    });
    if (count === 0) throw invalidToken();
    await tx.user.update({ where: { id: user.id }, data: { role, permissions, emailVerified: true } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await recordChange(tx, "invitation.accepted", {
      actorId: user.id,
      targetId: user.id,
      details: { role, permissions },
    });
  });
  return (await logIn({ email, password }, headers)).cookies;
}

function checkNewAccount(input) {
  const details = [];
  if (!input.firstName) details.push({ field: "firstName", message: "Enter your first name." });
  if (!input.lastName) details.push({ field: "lastName", message: "Enter your last name." });
  if (input.password.length < PASSWORD_LENGTH.min) {
    details.push({ field: "password", message: `Use at least ${PASSWORD_LENGTH.min} characters.` });
  }
  if (details.length > 0) throw validationError(undefined, { details });
}

/**
 * For `npm run owner:create` only: no route may call this. Whoever runs it can already write to the
 * database. An existing account is promoted and given the new password, in case a stranger opened it.
 */
export async function createOwner({ email, password, firstName, lastName }) {
  if (await getDatabase().user.findFirst({ where: { role: "OWNER" } }))
    throw conflict("This store already has an owner.");
  const engine = getEngine();
  await createCustomer({ email, password, firstName, lastName });
  const user = await findByEmail(email);
  const hash = await (await engine.$context).password.hash(password);
  await runInTransaction(async (tx) => {
    await tx.account.updateMany({
      where: { userId: user.id, providerId: "credential" },
      data: { password: hash },
    });
    await tx.user.update({
      where: { id: user.id },
      data: {
        role: "OWNER",
        permissions: [],
        status: "active",
        emailVerified: true,
        passwordChangedAt: new Date(),
      },
    });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await recordChange(tx, "owner.created", { actorId: null, targetId: user.id });
  });
  return { email };
}
