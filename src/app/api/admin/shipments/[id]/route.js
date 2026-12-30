import { authenticateStaff } from "@/server/auth/session";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { shipmentSchema, updateShipment } from "@/server/modules/orders";

/** Corrects the carrier, tracking and dates. The status has its own route. */
export const PUT = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const order = await updateShipment(actor, id, await parseJsonBody(request, shipmentSchema));
  notifySoon();
  return order;
});
