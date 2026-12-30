import { authenticateStaff } from "@/server/auth/session";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { moveShipment, moveShipmentSchema } from "@/server/modules/orders";

/** The next step of a parcel. The order follows: shipped when it leaves, delivered when it arrives. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const order = await moveShipment(actor, id, await parseJsonBody(request, moveShipmentSchema));
  notifySoon();
  return order;
});
