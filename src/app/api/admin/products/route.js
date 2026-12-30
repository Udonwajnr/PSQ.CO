import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { adminListProductsSchema, listAllProducts } from "@/server/modules/catalogue";

/** Staff only: every status, with stock counts and cost prices. */
export const GET = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  return listAllProducts(actor, parseSearchParams(request, adminListProductsSchema));
});
