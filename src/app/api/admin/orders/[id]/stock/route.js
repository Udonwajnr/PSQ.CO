import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { retryStock } from "@/server/modules/orders";

/** Tries again to set stock aside for a paid order that was short. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const result = await retryStock(actor, id);
  refreshCatalogue();
  return result;
});
