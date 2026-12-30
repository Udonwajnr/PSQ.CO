import "server-only";
import { z } from "zod";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase } from "@/server/db/connection";
import { pageSchema } from "@/server/http/fields";

/** Who changed what about the team. */

const PAGE_SIZE = 30;

export const listAuditSchema = z.strictObject({
  page: pageSchema.optional(),
});

const nameOf = async (tx, id) => {
  const user = id && (await tx.user.findUnique({ where: { id }, select: { name: true } }));
  return user?.name ?? null;
};

/** Who did it, for a history that keeps names. `actor` is null when the system did. */
export async function signature(tx, actor) {
  if (!actor) return { actorId: null, actorName: "System" };
  return { actorId: actor.id, actorName: (await nameOf(tx, actor.id)) ?? "Setup command" };
}

/**
 * Pass the transaction of the change itself, so neither exists without the other. `details` must
 * hold nothing secret. `targetName` is for someone who has no account yet.
 */
export async function recordChange(tx, action, { actorId, targetId = null, targetName, details = {} }) {
  await tx.auditEntry.create({
    data: {
      action,
      actorId,
      actorName: (await nameOf(tx, actorId)) ?? "Setup command",
      targetId,
      targetName: targetName ?? (await nameOf(tx, targetId)),
      details,
    },
  });
}

/** Part of deleting an account: what happened stays, who it was does not. */
export async function forgetPerson(tx, { id, email }) {
  const name = "Deleted account";
  await tx.auditEntry.updateMany({ where: { actorId: id }, data: { actorName: name } });
  await tx.auditEntry.updateMany({
    where: { OR: [{ targetId: id }, { targetName: email }] },
    data: { targetName: name },
  });
}

/** The newest first. Needs staff.manage. */
export async function listAuditEntries(actor, { page = 1 } = {}) {
  requirePermission(actor, "staff.manage");
  const database = getDatabase();
  const [rows, total] = await Promise.all([
    database.auditEntry.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    database.auditEntry.count(),
  ]);
  return {
    items: rows.map(({ id, action, actorName, targetName, details, createdAt }) => ({
      id,
      action,
      actorName,
      targetName,
      details,
      createdAt: createdAt.toISOString(),
    })),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}
