import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listOrders, listOrdersSchema } from "@/server/modules/orders";

export const GET = createRouteHandler(async (request) =>
  listOrders(await authenticateStaff(request), parseSearchParams(request, listOrdersSchema)),
);
