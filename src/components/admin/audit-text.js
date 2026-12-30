import { permissionLabels, roleLabels, statusLabels } from "@/config/staff-labels";

const TITLES = {
  "owner.created": ({ targetName }) => `${targetName} became the owner`,
  "invitation.sent": ({ actorName, targetName }) => `${actorName} invited ${targetName}`,
  "invitation.revoked": ({ actorName, targetName }) =>
    `${actorName} cancelled the invitation for ${targetName}`,
  "invitation.accepted": ({ actorName }) => `${actorName} joined the team`,
  "staff.changed": ({ actorName, targetName }) => `${actorName} changed the access of ${targetName}`,
  "staff.signed-out": ({ actorName, targetName }) => `${actorName} signed ${targetName} out everywhere`,
  "two-factor.on": ({ actorName }) => `${actorName} turned on two-step sign-in`,
  "two-factor.off": ({ actorName }) => `${actorName} turned off two-step sign-in`,
  "two-factor.reset": ({ actorName, targetName }) => `${actorName} reset two-step sign-in for ${targetName}`,
};

const list = (names) => names.map((name) => (permissionLabels[name] ?? name).toLowerCase()).join(", ");

/** One entry in words. */
export function describeEntry(entry) {
  const { details } = entry;
  const lines = [];
  if (details.from && details.to) {
    const { from, to } = details;
    if (from.role !== to.role) lines.push(`Role: ${roleLabels[from.role]} to ${roleLabels[to.role]}`);
    if (from.status !== to.status) lines.push(`Account: ${statusLabels[to.status].toLowerCase()}`);
    const added = to.permissions.filter((name) => !from.permissions.includes(name));
    const removed = from.permissions.filter((name) => !to.permissions.includes(name));
    if (added.length > 0) lines.push(`Can now: ${list(added)}`);
    if (removed.length > 0) lines.push(`Can no longer: ${list(removed)}`);
    if (lines.length === 0) lines.push("Saved without a difference");
  } else if (details.role) {
    lines.push(`Role: ${roleLabels[details.role]}`);
    if (details.permissions?.length > 0) lines.push(`Can: ${list(details.permissions)}`);
  }
  return { title: TITLES[entry.action]?.(entry) ?? entry.action, lines };
}
