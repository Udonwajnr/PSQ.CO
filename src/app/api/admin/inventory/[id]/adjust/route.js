import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { adjustStock, adjustStockSchema } from "@/server/modules/inventory";

export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const result = await adjustStock(actor, id, await parseJsonBody(request, adjustStockSchema));
  refreshCatalogue();
  return result;
});
