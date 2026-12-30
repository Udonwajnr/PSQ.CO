import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listShipments, listShipmentsSchema } from "@/server/modules/orders";

export const GET = createRouteHandler(async (request) =>
  listShipments(await authenticateStaff(request), parseSearchParams(request, listShipmentsSchema)),
);
