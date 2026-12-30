import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listReturns, listReturnsSchema } from "@/server/modules/orders";

export const GET = createRouteHandler(async (request) =>
  listReturns(await authenticateStaff(request), parseSearchParams(request, listReturnsSchema)),
);
