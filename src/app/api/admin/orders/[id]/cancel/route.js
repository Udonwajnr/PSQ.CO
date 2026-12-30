import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { cancelOrder, cancelSchema } from "@/server/modules/orders";

/** Puts the stock back on sale. Never sends money back. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const result = await cancelOrder(actor, id, await parseJsonBody(request, cancelSchema));
  refreshCatalogue();
  notifySoon();
  return result;
});
