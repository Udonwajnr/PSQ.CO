import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { decideReturn, decideReturnSchema } from "@/server/modules/orders";

export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const result = await decideReturn(actor, id, await parseJsonBody(request, decideReturnSchema));
  refreshCatalogue();
  return result;
});
