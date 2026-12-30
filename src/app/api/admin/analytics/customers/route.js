import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { customerSales, customerSalesSchema } from "@/server/modules/analytics";

/** Who bought in a period. Names need customers.read as well. */
export const GET = createRouteHandler(async (request) =>
  customerSales(await authenticateStaff(request), parseSearchParams(request, customerSalesSchema)),
);
