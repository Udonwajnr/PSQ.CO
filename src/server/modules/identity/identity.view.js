import "server-only";
import { effectivePermissions } from "@/server/auth/permissions";

/** Who is asking, for permission checks. Never sent to the browser. */
export const toActor = (user) => ({
  id: user.id,
  role: user.role,
  permissions: effectivePermissions(user),
});

/** What people see about themselves. */
export const toProfile = (user) => ({
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  emailVerified: user.emailVerified,
  twoFactorEnabled: user.twoFactorEnabled ?? false,
  phone: user.phone ?? null,
  image: user.image ?? null,
  createdAt: new Date(user.createdAt).toISOString(),
});

export const toSessionView = (session, currentId) => ({
  id: session.id,
  userAgent: session.userAgent ?? "",
  createdAt: session.createdAt.toISOString(),
  expiresAt: session.expiresAt.toISOString(),
  current: session.id === currentId,
});

export const toStaffView = (user) => ({
  id: user.id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  role: user.role,
  permissions: effectivePermissions(user),
  status: user.status,
  twoFactorEnabled: user.twoFactorEnabled,
  lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
});

export const toInvitationView = (invitation) => ({
  id: invitation.id,
  email: invitation.email,
  role: invitation.role,
  permissions: invitation.permissions,
  expiresAt: invitation.expiresAt.toISOString(),
});
