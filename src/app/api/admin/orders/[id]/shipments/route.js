import { authenticateStaff } from "@/server/auth/session";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { createShipment, shipmentSchema } from "@/server/modules/orders";

/** Makes the parcel of an order. Answers with the whole order. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const order = await createShipment(actor, id, await parseJsonBody(request, shipmentSchema));
  notifySoon();
  return Response.json({ data: order }, { status: 201 });
});
