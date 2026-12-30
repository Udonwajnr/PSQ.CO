import { authenticate } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { pageQuerySchema } from "@/server/http/fields";
import { listOwnOrders } from "@/server/modules/orders";

/** The signed-in customer's own orders. */
export const GET = createRouteHandler(async (request) =>
  listOwnOrders(await authenticate(request), parseSearchParams(request, pageQuerySchema)),
);
