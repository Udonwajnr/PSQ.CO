import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { removeSubscriber } from "@/server/modules/inbox";

export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  return removeSubscriber(actor, await parseId(params));
});
