import "server-only";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase } from "@/server/db/connection";
import { notFoundError } from "@/server/errors/app-error";
import { emailSchema, pageSchema, textSchema } from "@/server/http/fields";
import { canSendEmail, contactMessage, deliver } from "@/server/integrations/email";
import { signature } from "@/server/modules/audit";

const PAGE_SIZE = 20;

export const contactSchema = z.strictObject({
  name: textSchema("Enter your name.", 100),
  email: emailSchema,
  message: textSchema("Write a message.", 4000, { lines: true }),
  /** Hidden from people. Programs that fill in every field give themselves away. */
  website: z.string().max(200).optional(),
});

/**
 * Keeps the message, then tells the store by email when an address is set in config/site.js. The
 * inbox in the admin is the record; an email that fails loses nothing.
 */
export async function receiveMessage({ website, ...input }, { defer }) {
  if (website) return { received: true };
  await getDatabase().contactMessage.create({ data: input });
  const to = siteConfig.contact.email;
  if (to && canSendEmail()) defer(() => deliver(contactMessage(to, input)));
  return { received: true };
}

export const listMessagesSchema = z
  .strictObject({ show: z.enum(["open", "answered"]), page: pageSchema })
  .partial();

/** Open ones, the oldest first, because that person has waited longest. Answered ones, newest first. */
export async function listMessages(actor, { show = "open", page = 1 } = {}) {
  requirePermission(actor, "customers.read");
  const open = show === "open";
  const where = { answeredAt: open ? null : { not: null } };
  const [rows, total] = await Promise.all([
    getDatabase().contactMessage.findMany({
      where,
      orderBy: open ? [{ createdAt: "asc" }, { id: "asc" }] : [{ answeredAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getDatabase().contactMessage.count({ where }),
  ]);
  return {
    items: rows.map(({ answeredAt, createdAt, ...row }) => ({
      ...row,
      answeredAt: answeredAt?.toISOString() ?? null,
      createdAt: createdAt.toISOString(),
    })),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}

export const answerSchema = z.strictObject({ answered: z.boolean() });

export async function markAnswered(actor, id, { answered }) {
  requirePermission(actor, "customers.read");
  const database = getDatabase();
  const { actorName } = await signature(database, actor);
  const { count } = await database.contactMessage.updateMany({
    where: { id },
    data: answered
      ? { answeredAt: new Date(), answeredBy: actorName }
      : { answeredAt: null, answeredBy: null },
  });
  if (count === 0) throw notFoundError("This message isn’t here any more.");
  return { id, answered };
}
