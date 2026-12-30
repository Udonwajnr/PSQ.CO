import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { investigateOrder } from "@/server/modules/payments";

/** Asks Paystack about every payment of this order again. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const result = await investigateOrder(actor, id);
  refreshCatalogue();
  notifySoon();
  return result;
});
