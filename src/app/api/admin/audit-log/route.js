import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listAuditEntries, listAuditSchema } from "@/server/modules/audit";

/** Needs staff.manage. */
export const GET = createRouteHandler(async (request) =>
  listAuditEntries(await authenticateStaff(request), parseSearchParams(request, listAuditSchema)),
);
