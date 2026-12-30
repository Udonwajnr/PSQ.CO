import { authenticateStaff } from "@/server/auth/session";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { moveOrder, moveOrderSchema } from "@/server/modules/orders";

/** The next step of a paid order inside the store: preparing, packed. The parcel does the rest. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const order = await moveOrder(actor, id, await parseJsonBody(request, moveOrderSchema));
  notifySoon();
  return order;
});
