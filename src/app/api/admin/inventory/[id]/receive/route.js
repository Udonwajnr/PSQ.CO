import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { receiveStock, receiveStockSchema } from "@/server/modules/inventory";

export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const result = await receiveStock(actor, id, await parseJsonBody(request, receiveStockSchema));
  refreshCatalogue();
  return result;
});
