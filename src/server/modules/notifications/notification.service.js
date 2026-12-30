import "server-only";
import { z } from "zod";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase } from "@/server/db/connection";
import { conflict } from "@/server/errors/app-error";
import { pageSchema } from "@/server/http/fields";

const PAGE_SIZE = 30;

export const listNotificationsSchema = z
  .strictObject({
    status: z.enum(["WAITING", "SENDING", "SENT", "FAILED", "EXPIRED"]),
    page: pageSchema,
  })
  .partial();

const iso = (date) => date?.toISOString() ?? null;
export const toNotification = ({ id, kind, status, attempts, sentBy, sentAt, nextAttemptAt, ...row }) => ({
  id,
  kind,
  status,
  attempts,
  sentBy,
  sentAt: iso(sentAt),
  nextAttemptAt: status === "WAITING" ? iso(nextAttemptAt) : null,
  lastError: row.tries?.[0] && !row.tries[0].ok ? row.tries[0].error : null,
  createdAt: iso(row.createdAt),
});
export const WITH_LAST_TRY = { tries: { orderBy: { createdAt: "desc" }, take: 1 } };

export async function listNotifications(actor, { status, page = 1 } = {}) {
  requirePermission(actor, "orders.read");
  const where = status ? { status } : {};
  const [rows, total] = await Promise.all([
    getDatabase().notification.findMany({
      where,
      include: { ...WITH_LAST_TRY, order: { select: { id: true, number: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getDatabase().notification.count({ where }),
  ]);
  return {
    items: rows.map((row) => ({ ...toNotification(row), order: row.order })),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}

/** Puts a failed or expired message back in the outbox. One that was sent is never sent again. */
export async function retryNotification(actor, id) {
  requirePermission(actor, "orders.update");
  const { count } = await getDatabase().notification.updateMany({
    where: { id, status: { in: ["FAILED", "EXPIRED"] } },
    // As good as new, or it would count as too old again.
    data: { status: "WAITING", attempts: 0, nextAttemptAt: new Date(), createdAt: new Date() },
  });
  if (count === 0) throw conflict("This message isn’t waiting for a new try.");
  return { id, status: "WAITING" };
}
