import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { cancelSchema, declineCancellation } from "@/server/modules/orders";

/** Turns down a customer's wish to cancel. */
export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  return declineCancellation(actor, id, await parseJsonBody(request, cancelSchema));
});
