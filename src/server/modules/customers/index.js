import "server-only";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase } from "@/server/db/connection";
import { plain } from "@/server/db/plain";
import { pageSchema } from "@/server/http/fields";

/** Customer accounts, for staff. Accounts themselves are the identity module's work. */

const PAGE_SIZE = 25;
export const listCustomersSchema = z
  .strictObject({ q: z.string().trim().max(100), page: pageSchema })
  .partial();

/** The newest first. What someone spent is a sales figure, so it needs analytics.read as well. */
export async function listCustomers(actor, { q, page = 1, pageSize = PAGE_SIZE } = {}) {
  requirePermission(actor, "customers.read");
  const like = q ? `%${q.replace(/[\\%_]/g, "\\$&")}%` : null;
  const where = Prisma.sql`WHERE u.role = 'CUSTOMER'
    ${like ? Prisma.sql`AND (u.name ILIKE ${like} OR u.email ILIKE ${like})` : Prisma.empty}`;
  const database = getDatabase();
  const [rows, [{ total }]] = await Promise.all([
    database.$queryRaw`
      SELECT u.id, u.name, u.email, u.status::text, u."emailVerified", u."createdAt", s.orders, s.spent, s."lastOrderAt"
      FROM users u
      LEFT JOIN LATERAL (
        SELECT count(*)::int AS orders, max("paidAt") AS "lastOrderAt",
          coalesce(sum(total) FILTER (WHERE "refundStatus" <> 'REFUNDED'), 0)::bigint AS spent
        FROM orders WHERE "userId" = u.id AND "paidAt" IS NOT NULL
      ) s ON true
      ${where} ORDER BY u."createdAt" DESC, u.id DESC
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    database.$queryRaw`SELECT count(*)::int AS total FROM users u ${where}`,
  ]);
  const showMoney = actor.permissions.includes("analytics.read");
  return {
    items: plain(rows).map(({ spent, createdAt, lastOrderAt, ...row }) => ({
      ...row,
      ...(showMoney ? { spent } : {}),
      createdAt: createdAt.toISOString(),
      lastOrderAt: lastOrderAt?.toISOString() ?? null,
    })),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}
