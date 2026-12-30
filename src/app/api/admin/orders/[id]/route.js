import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { getOrder } from "@/server/modules/orders";

export const GET = createRouteHandler(async (request, { params }) =>
  getOrder(await authenticateStaff(request), await parseId(params)),
);
