import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { productSales, productSalesSchema } from "@/server/modules/analytics";

/** What was sold in a period, by product, variant or category. */
export const GET = createRouteHandler(async (request) =>
  productSales(await authenticateStaff(request), parseSearchParams(request, productSalesSchema)),
);
