import "server-only";

/** The columns or the index name behind a unique violation, as one string. Null for any other error. */
export function uniqueViolation(error) {
  if (error?.code !== "P2002") return null;
  const constraint = error.meta?.driverAdapterError?.cause?.constraint;
  return [error.meta?.target, constraint?.fields, constraint?.index].flat().filter(Boolean).join(" ") || "?";
}

export const isMissingReference = (error) => error?.code === "P2003";

// Prisma's own codes, then PostgreSQL's and the operating system's.
const UNREACHABLE = new Set(
  "P1000 P1001 P1002 P1003 P1008 P1017 P2024 P2028 53300 57P01 57P03 ECONNREFUSED ECONNRESET ETIMEDOUT ENOTFOUND".split(
    " ",
  ),
);

/** True when the database is down or full, as opposed to a mistake in a query. */
export function isDatabaseUnreachable(error) {
  for (let cause = error, depth = 0; cause && depth < 5; cause = cause.cause, depth += 1) {
    if (UNREACHABLE.has(cause.code) || UNREACHABLE.has(cause.cause?.originalCode)) return true;
    if (/timeout exceeded when trying to connect|Can't reach database server/i.test(cause.message))
      return true;
  }
  return false;
}
