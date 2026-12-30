import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listMovements, listMovementsSchema } from "@/server/modules/inventory";

export const GET = createRouteHandler(async (request) =>
  listMovements(await authenticateStaff(request), parseSearchParams(request, listMovementsSchema)),
);
