import "server-only";
import { z } from "zod";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase } from "@/server/db/connection";
import { notFoundError } from "@/server/errors/app-error";
import { emailSchema } from "@/server/http/fields";

const PAGE_SIZE = 50;

export const subscribeSchema = z.strictObject({
  email: emailSchema,
  website: z.string().max(200).optional(),
});

/** The answer is the same for an address that is on the list already, so nobody can test addresses. */
export async function subscribe({ email, website }) {
  if (!website) await getDatabase().subscriber.createMany({ data: [{ email }], skipDuplicates: true });
  return { subscribed: true };
}

export async function listSubscribers(actor, { page = 1 } = {}) {
  requirePermission(actor, "customers.read");
  const [rows, total] = await Promise.all([
    getDatabase().subscriber.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getDatabase().subscriber.count(),
  ]);
  return {
    items: rows.map(({ id, email, createdAt }) => ({ id, email, createdAt: createdAt.toISOString() })),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}

/** The whole list as a CSV file. More than looking at a page, so it needs settings.manage. */
export async function exportSubscribers(actor) {
  requirePermission(actor, "settings.manage");
  const rows = await getDatabase().subscriber.findMany({ orderBy: { createdAt: "asc" } });
  // A spreadsheet runs a cell that starts with one of these as a formula.
  const cell = (text) => `"${(/^[=+\-@\t]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  return ["email,joined", ...rows.map((row) => `${cell(row.email)},${row.createdAt.toISOString()}`), ""].join(
    "\r\n",
  );
}

/** For someone who asks to be taken off. Nothing of them is kept. */
export async function removeSubscriber(actor, id) {
  requirePermission(actor, "settings.manage");
  const { count } = await getDatabase().subscriber.deleteMany({ where: { id } });
  if (count === 0) throw notFoundError("This address isn’t on the list any more.");
  return { id };
}
