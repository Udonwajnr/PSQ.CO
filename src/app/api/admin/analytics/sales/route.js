import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { salesReport, salesQuerySchema } from "@/server/modules/analytics";

/** Money and orders in a period, beside the period before, and over time. */
export const GET = createRouteHandler(async (request) =>
  salesReport(await authenticateStaff(request), parseSearchParams(request, salesQuerySchema)),
);
